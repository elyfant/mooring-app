from __future__ import annotations

import copy
import os
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from mooring_api.db import get_db
from mooring_api.db import models as _models  # noqa: F401 — registers tables
from mooring_api.db.base import Base
from mooring_api.main import app

# A small but realistic single-point sub-surface mooring that solves cleanly.
# ~87 m long in 120 m of water: top float, wire, current meter, release, chain, anchor.
_ROVER_REQUEST: dict = {
    "mooring": {
        "name": "test-rover",
        "water_depth_m": 120,
        "seabed_type": "sand",
        "elements": [
            {"name": "top float", "kind": "float", "buoyancy_kg": 433,
             "length_m": 1.04, "diameter_m": 1.04, "drag": 0.65},
            {"name": "3/8 wire", "kind": "line", "buoyancy_kg": -0.33, "length_m": 75,
             "width_m": 0.009, "drag": 1.3, "material": 1, "breaking_load_kg": 5800},
            {"name": "RCM current meter", "kind": "instrument", "buoyancy_kg": -18.3,
             "length_m": 0.55, "width_m": 0.128, "drag": 1.3},
            {"name": "3/8 wire", "kind": "line", "buoyancy_kg": -0.33, "length_m": 5,
             "width_m": 0.009, "drag": 1.3, "material": 1},
            {"name": "acoustic release", "kind": "release", "buoyancy_kg": -28,
             "length_m": 0.94, "width_m": 0.13, "drag": 1.3},
            {"name": "chain", "kind": "line", "buoyancy_kg": -13, "length_m": 5,
             "width_m": 0.04, "drag": 1.3, "material": 1},
            {"name": "railway wheels", "kind": "anchor", "buoyancy_kg": -915,
             "length_m": 0.35, "width_m": 1.0, "drag": 1.3},
        ],
    },
    "flow": {
        "kind": "static",
        "profiles": [{"points": [
            {"z_m": 120, "u_ms": 0.5},
            {"z_m": 10, "u_ms": 0.15},
            {"z_m": 0, "u_ms": 0.0},
        ]}],
    },
}


@pytest.fixture(autouse=True)
def _no_rate_limit():
    """Rate-limit state is process-global (in-memory) and would bleed across
    tests; turn it off so tests can hammer the auth endpoints."""
    from mooring_api.ratelimit import limiter

    prev, limiter.enabled = limiter.enabled, False
    yield
    limiter.enabled = prev


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def rover_request() -> dict:
    return copy.deepcopy(_ROVER_REQUEST)


# --------------------------------------------------------------------------- #
# database-backed fixtures (auth tests etc.)
#
# These need a real Postgres — SQLite doesn't carry tz-aware timestamps or
# JSONB. Point TEST_DATABASE_URL at any Postgres (defaults to the local dev DB);
# every test runs inside a transaction that is rolled back, so nothing persists.
# Tests skip cleanly when no database is reachable.
# --------------------------------------------------------------------------- #

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://mooring:mooring@localhost:5434/mooring",
)


@pytest.fixture(scope="session")
def _engine():
    engine = create_engine(TEST_DATABASE_URL, connect_args={"connect_timeout": 3})
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception as exc:  # noqa: BLE001
        pytest.skip(f"no test database at {TEST_DATABASE_URL}: {exc}")
    Base.metadata.create_all(engine)  # no-op if migrations already ran
    yield engine
    engine.dispose()


@pytest.fixture
def db(_engine) -> Iterator[Session]:
    connection = _engine.connect()
    outer = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        outer.rollback()
        connection.close()


@pytest.fixture
def db_client(db: Session) -> Iterator[TestClient]:
    def _override_get_db() -> Iterator[Session]:
        yield db

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def outbox(monkeypatch) -> list[dict]:
    """Capture outgoing email instead of sending it."""
    sent: list[dict] = []

    async def _fake_send(to: str, subject: str, html: str) -> None:
        sent.append({"to": to, "subject": subject, "html": html})

    monkeypatch.setattr("mooring_api.auth.email.send_mail", _fake_send)
    return sent
