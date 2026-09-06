"""`/v1/moorings` — saved designs. Build phase 8 (architecture.md §8).

`PUT /v1/moorings/{id}` will write `moorings` + `mooring_elements` +
`current_profiles` in one transaction and snapshot the supplied analysis into
`mooring_analyses`.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from mooring_api.auth.dependencies import require_verified
from mooring_api.db.models import User

router = APIRouter(tags=["moorings"])

_NOT_YET = "build phase 8 — architecture.md §8"


@router.get("/moorings")
def list_moorings(user: User = Depends(require_verified)) -> None:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, _NOT_YET)


@router.post("/moorings", status_code=status.HTTP_201_CREATED)
def create_mooring(user: User = Depends(require_verified)) -> None:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, _NOT_YET)


@router.get("/moorings/{mooring_id}")
def get_mooring(mooring_id: int, user: User = Depends(require_verified)) -> None:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, _NOT_YET)


@router.put("/moorings/{mooring_id}")
def replace_mooring(mooring_id: int, user: User = Depends(require_verified)) -> None:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, _NOT_YET)


@router.delete("/moorings/{mooring_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_mooring(mooring_id: int, user: User = Depends(require_verified)) -> None:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, _NOT_YET)


@router.get("/moorings/{mooring_id}/analyses")
def list_analyses(mooring_id: int, user: User = Depends(require_verified)) -> None:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, _NOT_YET)
