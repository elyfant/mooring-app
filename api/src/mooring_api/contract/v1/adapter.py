"""The anti-corruption layer: `v1` schemas <-> `submoor` dataclasses.

**This is the single point that knows `submoor`'s internal shape.** When
`submoor` renames or adds a field, the fix lands here and nowhere else.

Not implemented yet — this is build phase 3 (architecture.md §4.1). The field
bookkeeping below already works: `tests/contract/test_no_unmapped_fields.py`
fails the moment `submoor.model.SolveResult` grows a field that is neither
mapped nor explicitly ignored, so a `submoor` bump can't silently drop an
output.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:  # avoid importing submoor at module load
    from submoor.model import SolveResult

    from .schemas import AnalyseRequest, AnalyseResponse


# --------------------------------------------------------------------------- #
# SolveResult field bookkeeping — keep in sync with `result_to_response`
# --------------------------------------------------------------------------- #

#: fields that `result_to_response` reads and surfaces in `AnalyseResponse`
MAPPED_FIELDS: set[str] = set()

#: fields deliberately not surfaced (internal, debug-only, or superseded)
EXPLICITLY_IGNORED: set[str] = {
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
    "node_z_neutral",
    "notes",
}
# As `result_to_response` is implemented, move names from EXPLICITLY_IGNORED
# into MAPPED_FIELDS.


def request_to_submoor(req: AnalyseRequest):
    """`AnalyseRequest` -> `(submoor.MooringModel, submoor.FlowProfile)`."""
    raise NotImplementedError("adapter.request_to_submoor — build phase 3 (architecture.md §4.1)")


def result_to_response(result: SolveResult, req: AnalyseRequest) -> AnalyseResponse:
    """`submoor.SolveResult` -> `AnalyseResponse`."""
    raise NotImplementedError("adapter.result_to_response — build phase 3 (architecture.md §4.1)")


def solver_error_response(req: AnalyseRequest, exc: Exception) -> AnalyseResponse:
    """A `submoor.SolverError` -> HTTP 200 body with `errors[]` populated."""
    raise NotImplementedError(
        "adapter.solver_error_response — build phase 3 (architecture.md §4.1)"
    )
