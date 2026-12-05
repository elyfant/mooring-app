"""The `/v1/analyse` wire format (architecture.md §4.2 / §4.3).

This is a *chosen* format, not a mirror of `submoor`'s dataclasses. When
`submoor` changes, `adapter.py` absorbs it and this file — hence the frontend —
stays put.
"""

from __future__ import annotations

import datetime as dt
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, Field

from .errors import Diagnostic

SchemaVersion = Literal["1"]


class Kind(StrEnum):
    float_ = "float"
    line = "line"
    fastener = "fastener"
    instrument = "instrument"
    release = "release"
    anchor = "anchor"
    misc = "misc"


class SeabedType(StrEnum):
    mud = "mud"
    sand = "sand"
    gravel = "gravel"
    rock = "rock"
    unknown = "unknown"


# --------------------------------------------------------------------------- #
# request
# --------------------------------------------------------------------------- #


class ElementSpec(BaseModel):
    component_ref: str | None = None  # catalogue slug, informational
    name: str
    kind: Kind
    buoyancy_kg: float  # net, +up; per-metre when kind == line
    length_m: float
    width_m: float = 0.0
    diameter_m: float = 0.0
    drag: float = 1.3
    material: int | None = None
    breaking_load_kg: float | None = None


class ClampOnSpec(ElementSpec):
    height_m: float  # height above the sea bed where it clamps


class FlowPoint(BaseModel):
    z_m: float  # height above the sea bed
    u_ms: float = 0.0
    v_ms: float = 0.0
    w_ms: float = 0.0


class FlowProfileSpec(BaseModel):
    t: dt.datetime | None = None
    points: list[FlowPoint] = Field(min_length=2)


class FlowSpec(BaseModel):
    kind: Literal["static", "timeseries"]
    profiles: list[FlowProfileSpec] = Field(min_length=1, max_length=5000)
    water_density_kgm3: float | None = None


class CriteriaSpec(BaseModel):
    max_excursion_fraction: float | None = None
    max_instrument_tilt_deg: float | None = None
    tension_fraction_wire: float | None = None
    tension_fraction_kevlar: float | None = None
    anchor_safety_factor: float | None = None


class MooringSpec(BaseModel):
    name: str = "mooring"
    water_depth_m: float = Field(gt=0)
    seabed_type: SeabedType = SeabedType.unknown
    elements: list[ElementSpec] = Field(min_length=2, max_length=200)
    clampons: list[ClampOnSpec] = Field(default_factory=list, max_length=200)


class AnalyseRequest(BaseModel):
    schema_version: SchemaVersion = "1"
    mooring: MooringSpec
    flow: FlowSpec
    criteria: CriteriaSpec | None = None


# --------------------------------------------------------------------------- #
# response
# --------------------------------------------------------------------------- #


class SummaryBlock(BaseModel):
    mooring_length_m: float
    water_depth_m: float
    net_buoyancy_kg: float  # of everything above the anchor (+up); the release reserve
    top_float_height_m: float
    top_float_height_neutral_m: float
    top_float_blowdown_m: float


class AnchorResult(BaseModel):
    total_tension_kg: float
    vertical_load_kg: float
    horizontal_load_kg: float
    weight_on_bottom_kg: float
    safe_wet_mass_kg: float
    safe_dry_lead_mass_kg: float
    safe_dry_railway_iron_mass_kg: float


class ElementResult(BaseModel):
    index: int
    name: str
    height_mid_m: float
    height_neutral_m: float
    blowdown_m: float
    excursion_m: float
    tilt_deg: float
    tilt_top_deg: float
    tilt_bottom_deg: float
    tension_top_kg: float
    tension_bottom_kg: float


class ClampOnResult(BaseModel):
    index: int
    name: str
    height_m: float
    height_neutral_m: float
    blowdown_m: float
    excursion_m: float
    tilt_deg: float
    host_element_index: int


class CriterionCheck(BaseModel):
    code: str
    label: str
    value: float
    threshold: float
    unit: str
    passed: bool


class Geometry(BaseModel):
    node_x: list[float]
    node_y: list[float]
    node_z: list[float]
    node_tension_kg: list[float]
    node_psi_deg: list[float]
    node_element_index: list[int]


class AnalyseResponse(BaseModel):
    schema_version: SchemaVersion = "1"
    submoor_version: str
    kind: Literal["static", "timeseries"]
    converged: bool
    iterations: int

    # null when a pre-solve failure (e.g. over-length mooring) means there is no
    # equilibrium to report — see errors[].
    summary: SummaryBlock | None = None
    anchor: AnchorResult | None = None
    elements: list[ElementResult] = Field(default_factory=list)
    clampons: list[ClampOnResult] = Field(default_factory=list)
    criteria_checks: list[CriterionCheck] = Field(default_factory=list)
    warnings: list[Diagnostic] = Field(default_factory=list)
    errors: list[Diagnostic] = Field(default_factory=list)
    geometry: Geometry | None = None
