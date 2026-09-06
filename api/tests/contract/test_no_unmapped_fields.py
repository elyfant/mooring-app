"""Tripwire: a `submoor` bump can't silently drop an analysis output.

Every field on `submoor.model.SolveResult` must be either mapped by the adapter
(`MAPPED_FIELDS`) or explicitly ignored (`EXPLICITLY_IGNORED`). When `submoor`
adds a field, this fails until someone decides which bucket it goes in.

See architecture.md §4.4.
"""

from __future__ import annotations

import dataclasses

from submoor.model import SolveResult

from mooring_api.contract.v1.adapter import EXPLICITLY_IGNORED, MAPPED_FIELDS


def test_every_solveresult_field_is_handled() -> None:
    handled = MAPPED_FIELDS | EXPLICITLY_IGNORED
    actual = {f.name for f in dataclasses.fields(SolveResult)}
    unmapped = actual - handled
    assert not unmapped, f"unmapped SolveResult fields — map or ignore in adapter.py: {unmapped}"


def test_no_stale_field_names() -> None:
    handled = MAPPED_FIELDS | EXPLICITLY_IGNORED
    actual = {f.name for f in dataclasses.fields(SolveResult)}
    stale = handled - actual
    assert not stale, f"adapter references SolveResult fields that no longer exist: {stale}"
