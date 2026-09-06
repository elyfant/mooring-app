"""Write the OpenAPI schema to api/openapi.json.

The committed file is the middle link in the type chain
`web types <- api OpenAPI <- api Pydantic schemas` (architecture.md §4.4): it
lets `web/` generate its client types offline, and CI regenerates + diffs it to
catch an unintended contract change.

    python scripts/dump_openapi.py
"""

from __future__ import annotations

import json
from pathlib import Path

from mooring_api.main import app

OUT = Path(__file__).resolve().parents[1] / "openapi.json"


def main() -> None:
    OUT.write_text(json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
