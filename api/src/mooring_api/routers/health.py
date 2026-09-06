"""Liveness / readiness and API metadata."""

from __future__ import annotations

from importlib.metadata import PackageNotFoundError, version

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from mooring_api import __version__
from mooring_api.contract.v1 import SCHEMA_VERSION
from mooring_api.db import get_db

router = APIRouter(tags=["health"])


def _submoor_version() -> str:
    try:
        return version("submoor")
    except PackageNotFoundError:  # pragma: no cover
        return "unknown"


@router.get("/healthz")
def healthz() -> dict:
    return {"status": "ok"}


@router.get("/healthz/db")
def healthz_db(db: Session = Depends(get_db)) -> dict:
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(503, "database unavailable") from exc
    return {"status": "ok"}


@router.get("/v1/meta")
def meta() -> dict:
    return {
        "api_version": __version__,
        "contract_version": SCHEMA_VERSION,
        "submoor_version": _submoor_version(),
    }
