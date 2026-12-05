"""The anti-corruption layer: `v1` schemas <-> `submoor` (architecture.md §4.1).

**The single point that knows `submoor`'s internal shape.** When `submoor`
renames or adds a field, the fix lands here and nowhere else — the wire format
in `schemas.py`, and therefore the frontend, does not move.

`submoor` is pinned to an exact version in pyproject.toml; upgrading it is a
deliberate PR gated by the contract tests in `tests/contract/`.

NOTE (redundant solves): `analyse` runs `solve_static` once per current profile.
The Hamilton design criteria are re-implemented here in `_evaluate_criteria`
rather than calling `submoor.analysis.dynamic_run`, so we keep each `SolveResult`
(needed for the geometry/detail blocks) and solve N times, not 2N. The threshold
values still come from `submoor.constants.DesignCriteria`. If `submoor` ever
grows an `evaluate(results, criteria) -> [Issue]` that doesn't re-solve, move to
it and delete `_evaluate_criteria`.
"""

from __future__ import annotations

import dataclasses
from importlib.metadata import PackageNotFoundError, version

import numpy as np
from submoor import (
    ClampOn,
    Element,
    FlowProfile,
    MooringModel,
    SolverError,
    SolveResult,
    solve_static,
)
from submoor.constants import ANCHOR_HOLD_WHOI, DESIGN_CRITERIA_DEFAULT, DesignCriteria

from .errors import Diagnostic, DiagnosticCode, Severity
from .schemas import (
    AnalyseRequest,
    AnalyseResponse,
    AnchorResult,
    ClampOnResult,
    CriterionCheck,
    ElementResult,
    Geometry,
    SummaryBlock,
)

SCHEMA_VERSION = "1"

_KEVLAR_MATERIAL = 6  # submoor material index; gets the 33% tension fraction
_SLOW_ITER = 2000  # converged but this slow -> SOLVER_SLOW_CONVERGENCE warning


# --------------------------------------------------------------------------- #
# SolveResult field bookkeeping — every field must be listed in exactly one set.
# `tests/contract/test_no_unmapped_fields.py` enforces this, so a `submoor` bump
# that adds an output field fails CI until it is classified here.
# --------------------------------------------------------------------------- #

MAPPED_FIELDS: set[str] = {
    "converged",
    "iterations",
    "water_depth",
    "mooring_length",
    "top_float_height",
    "top_float_height_neutral",
    "elements",
    "clampons",
    "anchor",
    "node_x",
    "node_y",
    "node_z",
    "node_tension_kg",
    "node_psi_deg",
    "node_element_index",
    "notes",
}
EXPLICITLY_IGNORED: set[str] = {
    # neutral (zero-current) node heights — the per-element `height_neutral` on
    # ElementState is surfaced instead; the raw neutral node array is not.
    "node_z_neutral",
}


# --------------------------------------------------------------------------- #
# public API
# --------------------------------------------------------------------------- #


def analyse(req: AnalyseRequest) -> AnalyseResponse:
    """Run the request through `submoor` and build the `v1` response.

    Always returns an `AnalyseResponse` (HTTP 200). A failed *analysis*
    (over-length mooring, non-convergence, ...) comes back with `errors[]`
    populated and `converged=False` — it is not an HTTP error. Only a genuine
    bug in this layer should escape as an exception.
    """
    model, flows = request_to_submoor(req)
    anchor_hold = _anchor_hold(req)
    criteria = _criteria_thresholds(req)
    structural = _structural_diagnostics(model)

    try:
        results = [solve_static(model, f, anchor_hold=anchor_hold) for f in flows]
    except SolverError as exc:
        return _error_response(req, exc, structural)

    return _build_response(req, model, results, criteria, anchor_hold, structural)


def request_to_submoor(req: AnalyseRequest) -> tuple[MooringModel, list[FlowProfile]]:
    """`AnalyseRequest` -> `(MooringModel, [FlowProfile])` (one profile for a
    static analysis, several for a time series)."""
    m = req.mooring
    elements = [
        Element(
            name=e.name,
            kind=str(e.kind),
            buoyancy=e.buoyancy_kg,
            length=e.length_m,
            width=e.width_m,
            diameter=e.diameter_m,
            drag=e.drag,
            material=e.material,
            breaking_load=e.breaking_load_kg,
        )
        for e in m.elements
    ]
    clampons = [
        ClampOn(
            name=c.name,
            kind=str(c.kind),
            buoyancy=c.buoyancy_kg,
            length=c.length_m,
            height=c.height_m,
            width=c.width_m,
            diameter=c.diameter_m,
            drag=c.drag,
            material=c.material,
            breaking_load=c.breaking_load_kg,
        )
        for c in m.clampons
    ]
    model = MooringModel(elements=elements, name=m.name, clampons=clampons)

    density = req.flow.water_density_kgm3
    flows: list[FlowProfile] = []
    for prof in req.flow.profiles:
        pts = sorted(prof.points, key=lambda p: p.z_m, reverse=True)  # surface -> bed
        flows.append(
            FlowProfile(
                z=[p.z_m for p in pts],
                u=[p.u_ms for p in pts],
                v=[p.v_ms for p in pts],
                w=[p.w_ms for p in pts],
                rho=[density] * len(pts) if density is not None else None,
                water_depth=m.water_depth_m,
            )
        )
    return model, flows


# --------------------------------------------------------------------------- #
# internals
# --------------------------------------------------------------------------- #


def _submoor_version() -> str:
    try:
        return version("submoor")
    except PackageNotFoundError:  # pragma: no cover
        return "unknown"


def _anchor_hold(req: AnalyseRequest):
    if req.criteria and req.criteria.anchor_safety_factor is not None:
        return dataclasses.replace(
            ANCHOR_HOLD_WHOI, safety_factor=req.criteria.anchor_safety_factor
        )
    return ANCHOR_HOLD_WHOI


def _criteria_thresholds(req: AnalyseRequest) -> DesignCriteria:
    c = DESIGN_CRITERIA_DEFAULT
    if req.criteria is None:
        return c
    fields = {f.name for f in dataclasses.fields(DesignCriteria)}
    overrides = {
        k: v for k, v in req.criteria.model_dump().items() if v is not None and k in fields
    }
    return dataclasses.replace(c, **overrides) if overrides else c


def _list(a: object) -> list[float]:
    return [float(x) for x in np.asarray(a).ravel()]


def _net_buoyancy_kg(req: AnalyseRequest) -> float:
    """Net buoyancy of everything above the anchor (+up), in kg — the reserve the
    anchor holds down and that surfaces the mooring on release (Hamilton crit. 4).
    Line buoyancy is per-metre, so scale by length; the last element is the anchor.
    """
    above_anchor = req.mooring.elements[:-1]
    total = sum(
        e.buoyancy_kg * e.length_m if e.kind == "line" else e.buoyancy_kg
        for e in above_anchor
    )
    total += sum(c.buoyancy_kg for c in req.mooring.clampons)
    return float(total)


def _structural_diagnostics(model: MooringModel) -> list[Diagnostic]:
    """The two cheap closed-form checks from `submoor.analysis.static_check`
    (no solve needed). Anchor holding is checked separately, from the solve."""
    arr = model.to_mdd_arrays()
    out: list[Diagnostic] = []

    if arr.B[0] <= 0:
        out.append(
            Diagnostic(
                code=DiagnosticCode.NO_TOP_FLOAT,
                severity=Severity.error,
                message="the top element has no positive buoyancy",
                element_index=0,
            )
        )

    cum = np.cumsum(arr.B[:-1])  # cumulative buoyancy from the top, excluding the anchor
    below = np.where(cum <= 0)[0]
    if below.size:
        i = int(below[0])
        out.append(
            Diagnostic(
                code=DiagnosticCode.BUOYANCY_BELOW_ZERO,
                severity=Severity.error,
                message=(
                    f"cumulative buoyancy from the top falls to {cum[i]:.1f} kg at "
                    f"element {i + 1} ({arr.names[i].strip()}); the mooring will not "
                    f"surface on release"
                ),
                element_index=i,
            )
        )
    return out


def _error_response(
    req: AnalyseRequest, exc: SolverError, structural: list[Diagnostic]
) -> AnalyseResponse:
    errors = list(structural)
    # submoor raises SolverError only for an over-length mooring today.
    errors.append(
        Diagnostic(
            code=DiagnosticCode.MOORING_OVER_LENGTH,
            severity=Severity.error,
            message=str(exc),
        )
    )
    return AnalyseResponse(
        schema_version="1",
        submoor_version=_submoor_version(),
        kind=req.flow.kind,
        converged=False,
        iterations=0,
        summary=None,
        anchor=None,
        elements=[],
        clampons=[],
        criteria_checks=[],
        warnings=[],
        errors=errors,
        geometry=None,
    )


def _build_response(
    req: AnalyseRequest,
    model: MooringModel,
    results: list[SolveResult],
    criteria: DesignCriteria,
    anchor_hold,
    structural: list[Diagnostic],
) -> AnalyseResponse:
    converged = all(r.converged for r in results)
    iterations = max(r.iterations for r in results)

    # representative solve for the geometry / detail blocks: the design-critical
    # case, i.e. the profile that produced the highest anchor tension.
    rep = max(results, key=lambda r: r.anchor.total_tension_kg)
    length = rep.mooring_length

    errors = list(structural)
    warnings: list[Diagnostic] = []

    if not converged:
        errors.append(
            Diagnostic(
                code=DiagnosticCode.NOT_CONVERGED,
                severity=Severity.error,
                message="the relaxation solver did not converge; results are unreliable",
            )
        )
    elif iterations >= _SLOW_ITER:
        warnings.append(
            Diagnostic(
                code=DiagnosticCode.SOLVER_SLOW_CONVERGENCE,
                severity=Severity.warning,
                message=(
                    f"the solver needed {iterations} iterations to converge — check the "
                    f"current profile for strong shear"
                ),
            )
        )

    checks: list[CriterionCheck] = []
    checks += _evaluate_criteria(req, results, criteria, length, warnings)
    checks.append(_anchor_check(results, anchor_hold, model, errors, warnings))

    # solver notes (e.g. clamp-on re-attachment) -> info diagnostics; drop the
    # convergence note, it duplicates NOT_CONVERGED.
    for note in dict.fromkeys(n for r in results for n in r.notes):
        if "converge" in note.lower():
            continue
        warnings.append(
            Diagnostic(code="SOLVER_NOTE", severity=Severity.info, message=note)
        )

    summary = SummaryBlock(
        mooring_length_m=length,
        water_depth_m=rep.water_depth,
        net_buoyancy_kg=_net_buoyancy_kg(req),
        top_float_height_m=rep.top_float_height,
        top_float_height_neutral_m=rep.top_float_height_neutral,
        top_float_blowdown_m=rep.top_float_blowdown,
    )
    anchor = AnchorResult(
        total_tension_kg=rep.anchor.total_tension_kg,
        vertical_load_kg=rep.anchor.vertical_load_kg,
        horizontal_load_kg=rep.anchor.horizontal_load_kg,
        weight_on_bottom_kg=rep.anchor.weight_on_bottom_kg,
        safe_wet_mass_kg=rep.anchor.safe_wet_mass_kg,
        safe_dry_lead_mass_kg=rep.anchor.safe_dry_lead_mass_kg,
        safe_dry_railway_iron_mass_kg=rep.anchor.safe_dry_railway_iron_mass_kg,
    )
    elements = [
        ElementResult(
            index=e.index,
            name=e.name,
            height_mid_m=e.height_mid,
            height_neutral_m=e.height_neutral,
            blowdown_m=e.blowdown,
            excursion_m=e.excursion,
            tilt_deg=e.tilt_deg,
            tilt_top_deg=e.tilt_top_deg,
            tilt_bottom_deg=e.tilt_bottom_deg,
            tension_top_kg=e.tension_top_kg,
            tension_bottom_kg=e.tension_bottom_kg,
        )
        for e in rep.elements
    ]
    clampons = [
        ClampOnResult(
            index=c.index,
            name=c.name,
            height_m=c.height,
            height_neutral_m=c.height_neutral,
            blowdown_m=c.blowdown,
            excursion_m=c.excursion,
            tilt_deg=c.tilt_deg,
            host_element_index=c.host_element_index,
        )
        for c in rep.clampons
    ]
    geometry = Geometry(
        node_x=_list(rep.node_x),
        node_y=_list(rep.node_y),
        node_z=_list(rep.node_z),
        node_tension_kg=_list(rep.node_tension_kg),
        node_psi_deg=_list(rep.node_psi_deg),
        node_element_index=[int(i) for i in np.asarray(rep.node_element_index).ravel()],
    )

    return AnalyseResponse(
        schema_version="1",
        submoor_version=_submoor_version(),
        kind=req.flow.kind,
        converged=converged,
        iterations=iterations,
        summary=summary,
        anchor=anchor,
        elements=elements,
        clampons=clampons,
        criteria_checks=checks,
        warnings=warnings,
        errors=errors,
        geometry=geometry,
    )


def _evaluate_criteria(
    req: AnalyseRequest,
    results: list[SolveResult],
    criteria: DesignCriteria,
    length: float,
    warnings: list[Diagnostic],
) -> list[CriterionCheck]:
    """Hamilton (1989) line criteria over the envelope of all profiles.

    Mirrors `submoor.analysis.dynamic_run`; thresholds come from `criteria`.
    """
    el_specs = req.mooring.elements
    co_specs = req.mooring.clampons

    # --- 1. blow-down (Hamilton crit. 1: vertical excursion < X% of length) ---
    worst_bd_frac, worst_bd_name = 0.0, None
    for r in results:
        for e in r.elements:
            frac = e.blowdown / length if length else 0.0
            if frac > worst_bd_frac:
                worst_bd_frac, worst_bd_name = frac, e.name
        for c in r.clampons:
            frac = c.blowdown / length if length else 0.0
            if frac > worst_bd_frac:
                worst_bd_frac, worst_bd_name = frac, c.name
    bd_ok = worst_bd_frac <= criteria.max_excursion_fraction
    if not bd_ok:
        warnings.append(
            Diagnostic(
                code=DiagnosticCode.EXCURSION_EXCEEDS_CRITERION,
                severity=Severity.warning,
                message=(
                    f"{worst_bd_name}: blow-down is {worst_bd_frac * 100:.0f}% of the "
                    f"mooring length (limit {criteria.max_excursion_fraction * 100:.0f}%)"
                ),
            )
        )

    # --- 2. instrument tilt ---
    worst_tilt, worst_tilt_name = 0.0, None
    for r in results:
        for e in r.elements:
            if el_specs[e.index].kind == "instrument" and abs(e.tilt_deg) > worst_tilt:
                worst_tilt, worst_tilt_name = abs(e.tilt_deg), e.name
        for c in r.clampons:
            if co_specs[c.index].kind == "instrument" and abs(c.tilt_deg) > worst_tilt:
                worst_tilt, worst_tilt_name = abs(c.tilt_deg), c.name
    tilt_ok = worst_tilt <= criteria.max_instrument_tilt_deg
    if not tilt_ok:
        warnings.append(
            Diagnostic(
                code=DiagnosticCode.TILT_EXCEEDS_CRITERION,
                severity=Severity.warning,
                message=(
                    f"{worst_tilt_name}: instrument tilt {worst_tilt:.0f}° exceeds "
                    f"{criteria.max_instrument_tilt_deg:.0f}°"
                ),
            )
        )

    # --- 3. line tension vs a fraction of breaking load ---
    worst_util, worst_util_name = 0.0, None
    for r in results:
        for e in r.elements:
            spec = el_specs[e.index]
            if not spec.breaking_load_kg:
                continue
            frac = (
                criteria.tension_fraction_kevlar
                if spec.material == _KEVLAR_MATERIAL
                else criteria.tension_fraction_wire
            )
            util = e.tension_top_kg / (frac * spec.breaking_load_kg)
            if util > worst_util:
                worst_util, worst_util_name = util, spec.name
    tension_ok = worst_util <= 1.0
    if not tension_ok:
        warnings.append(
            Diagnostic(
                code=DiagnosticCode.TENSION_EXCEEDS_CRITERION,
                severity=Severity.warning,
                message=(
                    f"{worst_util_name}: line tension is {worst_util * 100:.0f}% of its "
                    f"working limit"
                ),
            )
        )

    return [
        CriterionCheck(
            code="blowdown",
            label="Blow-down (worst element)",
            value=round(worst_bd_frac * 100, 1),
            threshold=round(criteria.max_excursion_fraction * 100, 1),
            unit="% of mooring length",
            passed=bd_ok,
        ),
        CriterionCheck(
            code="instrument_tilt",
            label="Instrument tilt (worst)",
            value=round(worst_tilt, 1),
            threshold=round(criteria.max_instrument_tilt_deg, 1),
            unit="deg",
            passed=tilt_ok,
        ),
        CriterionCheck(
            code="line_tension",
            label="Line tension (worst utilisation)",
            value=round(worst_util * 100, 1),
            threshold=100.0,
            unit="% of working limit",
            passed=tension_ok,
        ),
    ]


def _anchor_check(
    results: list[SolveResult],
    anchor_hold,
    model: MooringModel,
    errors: list[Diagnostic],
    warnings: list[Diagnostic],
) -> CriterionCheck:
    worst_wob = max(r.anchor.weight_on_bottom_kg for r in results)  # least negative
    arr = model.to_mdd_arrays()
    reserve = anchor_hold.safety_factor * abs(float(arr.B[:-1].sum()))

    if worst_wob >= 0:
        errors.append(
            Diagnostic(
                code=DiagnosticCode.ANCHOR_TOO_LIGHT,
                severity=Severity.error,
                message=(
                    f"weight on the bottom is {worst_wob:+.1f} kg in the worst case — the "
                    f"anchor lifts (it must stay negative)"
                ),
            )
        )
    elif abs(worst_wob) < reserve:
        warnings.append(
            Diagnostic(
                code=DiagnosticCode.ANCHOR_MARGIN_LOW,
                severity=Severity.warning,
                message=(
                    f"anchor holding margin is thin: weight on bottom {worst_wob:.1f} kg "
                    f"vs a {anchor_hold.safety_factor:g}× reserve-buoyancy target of "
                    f"{reserve:.1f} kg"
                ),
            )
        )

    return CriterionCheck(
        code="anchor_holding",
        label="Weight on the bottom (worst case)",
        value=round(worst_wob, 1),
        threshold=0.0,
        unit="kg (must be negative)",
        passed=worst_wob < 0,
    )
