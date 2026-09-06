"""`POST /v1/analyse` — anonymous, stateless, rate-limited (architecture.md §4)."""

from __future__ import annotations

from fastapi import APIRouter, Request

from mooring_api.contract.v1 import adapter
from mooring_api.contract.v1.schemas import AnalyseRequest, AnalyseResponse
from mooring_api.ratelimit import limiter

router = APIRouter(tags=["analyse"])


@router.post("/analyse", response_model=AnalyseResponse)
@limiter.limit("30/minute")
def analyse(request: Request, body: AnalyseRequest) -> AnalyseResponse:
    # `adapter.analyse` always returns a response (HTTP 200). A failed analysis
    # (over-length, non-convergence, ...) comes back with errors[] populated, not
    # as an HTTP error. Only a genuine bug in the adapter escapes -> FastAPI 500.
    return adapter.analyse(body)
