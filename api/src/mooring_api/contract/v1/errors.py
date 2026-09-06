"""Stable diagnostic-code taxonomy for `/v1/analyse` (architecture.md §4.3).

Adding a new code is always backwards-compatible — the frontend renders an
unknown code generically. Removing or renaming a code is a breaking change and
needs `/v2`.
"""

from __future__ import annotations

from enum import StrEnum

from pydantic import BaseModel


class Severity(StrEnum):
    error = "error"
    warning = "warning"
    info = "info"


class DiagnosticCode(StrEnum):
    # errors — analysis invalid or unsafe
    NOT_CONVERGED = "NOT_CONVERGED"
    MOORING_OVER_LENGTH = "MOORING_OVER_LENGTH"
    NO_TOP_FLOAT = "NO_TOP_FLOAT"
    BUOYANCY_BELOW_ZERO = "BUOYANCY_BELOW_ZERO"
    ANCHOR_TOO_LIGHT = "ANCHOR_TOO_LIGHT"
    # warnings — design criteria not met
    ANCHOR_MARGIN_LOW = "ANCHOR_MARGIN_LOW"
    EXCURSION_EXCEEDS_CRITERION = "EXCURSION_EXCEEDS_CRITERION"
    TILT_EXCEEDS_CRITERION = "TILT_EXCEEDS_CRITERION"
    TENSION_EXCEEDS_CRITERION = "TENSION_EXCEEDS_CRITERION"
    SOLVER_SLOW_CONVERGENCE = "SOLVER_SLOW_CONVERGENCE"


class Diagnostic(BaseModel):
    code: str  # a DiagnosticCode value, but kept `str` so unknown codes round-trip
    severity: Severity
    message: str
    element_index: int | None = None
