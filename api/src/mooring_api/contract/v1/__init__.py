"""Version 1 of the analysis contract.

This package is the **anti-corruption layer** between the web app and `submoor`
(architecture.md §4, "Option A"):

- `schemas.py`  — the versioned wire format (Pydantic). What the frontend sees.
- `adapter.py`  — maps `schemas` <-> `submoor` dataclasses. The ONLY place that
                  knows `submoor`'s internal shape.
- `errors.py`   — the stable Diagnostic code taxonomy.

`submoor` is pinned to an exact version in pyproject.toml; upgrading it is a
deliberate PR gated by the contract tests in `tests/contract/`.
"""

SCHEMA_VERSION = "1"
