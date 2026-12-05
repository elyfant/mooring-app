"""`/v1/components` — the catalogue.

`GET` works (shared components for everyone, plus your own when signed in).
Writes are build phase 9.
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from mooring_api.auth.dependencies import get_current_user, require_verified
from mooring_api.db import get_db
from mooring_api.db.models import MooringComponent, User

router = APIRouter(tags=["components"])


class ComponentOut(BaseModel):
    model_config = {"from_attributes": True}

    id: int
    slug: str
    name: str
    short_name: str | None
    long_name: str | None
    kind: str
    is_clampon: bool
    buoyancy_kg: float
    length_m: float | None
    width_m: float | None
    diameter_m: float | None
    drag: float
    drag_tangential: float | None
    material: int | None
    breaking_load_kg: float | None
    gimballed: bool | None
    image_path: str | None
    owner_id: int | None
    source: str | None
    review: bool
    created_at: dt.datetime


@router.get("/components", response_model=list[ComponentOut])
def list_components(
    kind: str | None = None,
    q: str | None = None,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_current_user),
) -> list[MooringComponent]:
    stmt = select(MooringComponent).where(MooringComponent.archived_at.is_(None))
    if user is not None:
        stmt = stmt.where(
            or_(MooringComponent.owner_id.is_(None), MooringComponent.owner_id == user.id)
        )
    else:
        stmt = stmt.where(MooringComponent.owner_id.is_(None))
    if kind:
        stmt = stmt.where(MooringComponent.kind == kind)
    if q:
        stmt = stmt.where(MooringComponent.name.ilike(f"%{q}%"))
    stmt = stmt.order_by(MooringComponent.kind, MooringComponent.name)
    return list(db.scalars(stmt))


@router.post("/components", status_code=status.HTTP_501_NOT_IMPLEMENTED)
def create_component(user: User = Depends(require_verified)) -> None:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "build phase 9 — architecture.md §8")


@router.patch("/components/{component_id}", status_code=status.HTTP_501_NOT_IMPLEMENTED)
def update_component(component_id: int, user: User = Depends(require_verified)) -> None:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "build phase 9 — architecture.md §8")


@router.delete("/components/{component_id}", status_code=status.HTTP_501_NOT_IMPLEMENTED)
def delete_component(component_id: int, user: User = Depends(require_verified)) -> None:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "build phase 9 — architecture.md §8")
