"""`POST /v1/analyse` — anonymous, stateless, rate-limited.

The route is fully wired; the `submoor` adapter is not (build phase 3), so it
currently returns 501. See architecture.md §4.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request, status

from mooring_api.contract.v1 import adapter
from mooring_api.contract.v1.schemas import AnalyseRequest, AnalyseResponse
from mooring_api.ratelimit import limiter

router = APIRouter(tags=["analyse"])


@router.post("/analyse", response_model=AnalyseResponse)
@limiter.limit("30/minute")
def analyse(request: Request, body: AnalyseRequest):
    # Import here so a missing/broken submoor doesn't break app startup.
    from submoor import SolverError, solve_static

    try:
        mooring, flow = adapter.request_to_submoor(body)
        result = solve_static(mooring, flow)
    except NotImplementedError as exc:
        raise HTTPException(
            status.HTTP_501_NOT_IMPLEMENTED,
            f"analysis pipeline not wired yet: {exc}",
        ) from exc
    except SolverError as exc:
        # A failed *analysis* is still HTTP 200 with errors[] (architecture.md §4.3).
        return adapter.solver_error_response(body, exc)

    return adapter.result_to_response(result, body)
