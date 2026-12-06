"""`/v1/moorings` — saved designs (build phase 8, architecture.md §5 / §8).

A design is stored as `moorings` + ordered `mooring_elements` (each carrying the
full resolved `spec`, so custom elements round-trip) + one `current_profiles`
row. `PUT` replaces the whole design in one transaction; when the request
carries an `analysis`, it is snapshotted into `mooring_analyses` (immutable).
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from mooring_api.auth.dependencies import require_verified
from mooring_api.db import get_db
from mooring_api.db.models import (
    CurrentProfile,
    Mooring,
    MooringAnalysis,
    MooringComponent,
    MooringElement,
    User,
)
from mooring_api.util import utcnow

router = APIRouter(tags=["moorings"])


# --------------------------------------------------------------------------- #
# schemas
# --------------------------------------------------------------------------- #


class ElementIn(BaseModel):
    component_ref: str | None = None  # catalogue slug, provenance
    name: str
    short_name: str | None = None
    long_name: str | None = None
    kind: str
    buoyancy_kg: float
    length_m: float
    width_m: float = 0.0
    diameter_m: float = 0.0
    drag: float = 1.3
    material: int | None = None
    # anchor-only bookkeeping: buoyancy_kg is always the solver's wet (submerged)
    # weight, but that's not the number people reading the build sheet order or
    # lift — these carry the dry/air mass and the material it was derived from,
    # purely for display; the solver never sees them.
    anchor_air_mass_kg: float | None = None
    anchor_material: str | None = None
    breaking_load_kg: float | None = None


class ClampOnIn(ElementIn):
    height_m: float


class CurrentPointIn(BaseModel):
    z_m: float
    u_ms: float = 0.0
    v_ms: float = 0.0
    w_ms: float = 0.0


class AnalysisSnapshotIn(BaseModel):
    request: dict
    response: dict


class MooringIn(BaseModel):
    name: str = "Untitled mooring"
    description: str | None = None
    water_depth_m: float = Field(gt=0)
    seabed_type: str = "unknown"
    elements: list[ElementIn] = Field(default_factory=list, max_length=200)
    clampons: list[ClampOnIn] = Field(default_factory=list, max_length=200)
    current: list[CurrentPointIn] = Field(default_factory=list, max_length=5000)
    analysis: AnalysisSnapshotIn | None = None


class MooringOut(BaseModel):
    id: int
    name: str
    description: str | None
    water_depth_m: float
    seabed_type: str | None
    elements: list[ElementIn]
    clampons: list[ClampOnIn]
    current: list[CurrentPointIn]
    created_at: dt.datetime
    updated_at: dt.datetime


class MooringSummaryOut(BaseModel):
    id: int
    name: str
    description: str | None
    water_depth_m: float
    seabed_type: str | None
    element_count: int
    updated_at: dt.datetime
    last_analysis_at: dt.datetime | None
    last_analysis_passed: bool | None


class AnalysisOut(BaseModel):
    id: int
    kind: str
    schema_version: str
    submoor_version: str
    passed: bool | None
    created_at: dt.datetime
    request_snapshot: dict
    response_snapshot: dict


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #


def _get_owned(db: Session, mooring_id: int, user: User) -> Mooring:
    m = db.scalar(
        select(Mooring)
        .where(Mooring.id == mooring_id)
        .options(selectinload(Mooring.elements), selectinload(Mooring.current_profiles))
    )
    if m is None or m.owner_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "mooring not found")
    return m


def _analysis_passed(response: dict) -> bool | None:
    if response.get("errors"):
        return False
    checks = response.get("criteria_checks") or []
    if response.get("converged") is False:
        return False
    if not checks:
        return None
    return all(c.get("passed") for c in checks)


def _write(db: Session, m: Mooring, body: MooringIn) -> None:
    m.name = body.name
    m.description = body.description
    m.water_depth_m = body.water_depth_m
    m.seabed_type = body.seabed_type
    m.updated_at = utcnow()

    for row in (*m.elements, *m.current_profiles):
        db.delete(row)
    db.flush()

    slugs = {e.component_ref for e in (*body.elements, *body.clampons) if e.component_ref}
    id_by_slug: dict[str, int] = {}
    if slugs:
        for cid, slug in db.execute(
            select(MooringComponent.id, MooringComponent.slug).where(
                MooringComponent.slug.in_(slugs)
            )
        ):
            id_by_slug[slug] = cid

    for i, e in enumerate(body.elements):
        db.add(
            MooringElement(
                mooring_id=m.id,
                position=i,
                role="inline",
                component_id=id_by_slug.get(e.component_ref or ""),
                spec=e.model_dump(),
            )
        )
    for i, c in enumerate(body.clampons):
        db.add(
            MooringElement(
                mooring_id=m.id,
                position=i,
                role="clampon",
                component_id=id_by_slug.get(c.component_ref or ""),
                spec=c.model_dump(),
            )
        )
    if body.current:
        db.add(
            CurrentProfile(
                mooring_id=m.id,
                kind="static",
                data={"points": [p.model_dump() for p in body.current]},
            )
        )
    if body.analysis is not None:
        resp = body.analysis.response
        db.add(
            MooringAnalysis(
                mooring_id=m.id,
                kind=str(resp.get("kind", "static")),
                schema_version=str(resp.get("schema_version", "1")),
                submoor_version=str(resp.get("submoor_version", "unknown")),
                request_snapshot=body.analysis.request,
                response_snapshot=resp,
                passed=_analysis_passed(resp),
            )
        )


def _to_out(m: Mooring) -> MooringOut:
    inline = sorted((e for e in m.elements if e.role == "inline"), key=lambda e: e.position)
    clamp = sorted((e for e in m.elements if e.role == "clampon"), key=lambda e: e.position)
    cp = m.current_profiles[0] if m.current_profiles else None
    return MooringOut(
        id=m.id,
        name=m.name,
        description=m.description,
        water_depth_m=m.water_depth_m,
        seabed_type=m.seabed_type,
        elements=[ElementIn(**e.spec) for e in inline],
        clampons=[ClampOnIn(**e.spec) for e in clamp],
        current=[CurrentPointIn(**p) for p in (cp.data.get("points", []) if cp else [])],
        created_at=m.created_at,
        updated_at=m.updated_at,
    )


# --------------------------------------------------------------------------- #
# endpoints
# --------------------------------------------------------------------------- #


@router.get("/moorings", response_model=list[MooringSummaryOut])
def list_moorings(
    db: Session = Depends(get_db), user: User = Depends(require_verified)
) -> list[MooringSummaryOut]:
    moorings = (
        db.scalars(
            select(Mooring)
            .where(Mooring.owner_id == user.id)
            .order_by(Mooring.updated_at.desc())
            .options(selectinload(Mooring.elements))
        )
        .all()
    )
    out: list[MooringSummaryOut] = []
    for m in moorings:
        last = db.scalar(
            select(MooringAnalysis)
            .where(MooringAnalysis.mooring_id == m.id)
            .order_by(MooringAnalysis.created_at.desc())
            .limit(1)
        )
        out.append(
            MooringSummaryOut(
                id=m.id,
                name=m.name,
                description=m.description,
                water_depth_m=m.water_depth_m,
                seabed_type=m.seabed_type,
                element_count=sum(1 for e in m.elements if e.role == "inline"),
                updated_at=m.updated_at,
                last_analysis_at=last.created_at if last else None,
                last_analysis_passed=last.passed if last else None,
            )
        )
    return out


@router.post("/moorings", response_model=MooringOut, status_code=status.HTTP_201_CREATED)
def create_mooring(
    body: MooringIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
) -> MooringOut:
    m = Mooring(owner_id=user.id, name=body.name, water_depth_m=body.water_depth_m)
    db.add(m)
    db.flush()
    _write(db, m, body)
    db.commit()
    db.refresh(m)
    return _to_out(m)


@router.get("/moorings/{mooring_id}", response_model=MooringOut)
def get_mooring(
    mooring_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
) -> MooringOut:
    return _to_out(_get_owned(db, mooring_id, user))


@router.put("/moorings/{mooring_id}", response_model=MooringOut)
def replace_mooring(
    mooring_id: int,
    body: MooringIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
) -> MooringOut:
    m = _get_owned(db, mooring_id, user)
    _write(db, m, body)
    db.commit()
    db.refresh(m)
    return _to_out(m)


@router.delete("/moorings/{mooring_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_mooring(
    mooring_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
) -> None:
    db.delete(_get_owned(db, mooring_id, user))
    db.commit()


@router.get("/moorings/{mooring_id}/analyses", response_model=list[AnalysisOut])
def list_analyses(
    mooring_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_verified),
) -> list[AnalysisOut]:
    _get_owned(db, mooring_id, user)  # ownership check
    rows = db.scalars(
        select(MooringAnalysis)
        .where(MooringAnalysis.mooring_id == mooring_id)
        .order_by(MooringAnalysis.created_at.desc())
    ).all()
    return [
        AnalysisOut(
            id=r.id,
            kind=r.kind,
            schema_version=r.schema_version,
            submoor_version=r.submoor_version,
            passed=r.passed,
            created_at=r.created_at,
            request_snapshot=r.request_snapshot,
            response_snapshot=r.response_snapshot,
        )
        for r in rows
    ]
