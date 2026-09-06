"""Liveness / readiness and API metadata."""

from __future__ import annotations

from importlib.metadata import PackageNotFoundError, version

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from mooring_api import __version__
from mooring_api.contract.v1 import SCHEMA_VERSION
from mooring_api.db import get_db

router = APIRouter(tags=["health"])


class HealthOut(BaseModel):
    status: str


class MetaOut(BaseModel):
    api_version: str
    contract_version: str
    submoor_version: str


def _submoor_version() -> str:
    try:
        return version("submoor")
    except PackageNotFoundError:  # pragma: no cover
        return "unknown"


@router.get("/healthz", response_model=HealthOut)
def healthz() -> HealthOut:
    return HealthOut(status="ok")


@router.get("/healthz/db", response_model=HealthOut)
def healthz_db(db: Session = Depends(get_db)) -> HealthOut:
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(503, "database unavailable") from exc
    return HealthOut(status="ok")


@router.get("/v1/meta", response_model=MetaOut)
def meta() -> MetaOut:
    return MetaOut(
        api_version=__version__,
        contract_version=SCHEMA_VERSION,
        submoor_version=_submoor_version(),
    )
