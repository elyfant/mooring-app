"""Saved designs — needs a Postgres (see conftest); skips cleanly without one."""

from __future__ import annotations

import re

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from mooring_api.db.models import MooringComponent

PW = "correct horse battery staple"


def _auth(client: TestClient, outbox: list[dict], email: str = "owner@example.org") -> dict:
    client.post("/v1/auth/register", json={"email": email, "password": PW})
    token = re.search(r"token=([A-Za-z0-9_-]+)", outbox[-1]["html"]).group(1)
    client.get("/v1/auth/verify", params={"token": token})
    r = client.post("/v1/auth/login", json={"email": email, "password": PW})
    return {"Authorization": f"Bearer {r.json()['token']}"}


def _design(**over) -> dict:
    d = {
        "name": "Rover mooring",
        "water_depth_m": 120,
        "seabed_type": "sand",
        "elements": [
            {"name": "float", "kind": "float", "buoyancy_kg": 433, "length_m": 1.04},
            {"component_ref": "test:wire", "name": "wire", "kind": "line",
             "buoyancy_kg": -0.33, "length_m": 75, "width_m": 0.009, "material": 1},
            {"name": "anchor", "kind": "anchor", "buoyancy_kg": -915, "length_m": 0.35},
        ],
        "clampons": [
            {"name": "logger", "kind": "instrument", "buoyancy_kg": -0.2,
             "length_m": 0.1, "height_m": 60},
        ],
        "current": [
            {"z_m": 120, "u_ms": 0.5},
            {"z_m": 0, "u_ms": 0.0},
        ],
    }
    d.update(over)
    return d


def test_create_get_update_delete(
    db_client: TestClient, db: Session, outbox: list[dict]
) -> None:
    db.add(MooringComponent(slug="test:wire", name="wire", kind="line", buoyancy_kg=-0.33))
    db.flush()
    h = _auth(db_client, outbox)

    r = db_client.post("/v1/moorings", json=_design(), headers=h)
    assert r.status_code == 201
    m = r.json()
    mid = m["id"]
    assert m["name"] == "Rover mooring"
    assert len(m["elements"]) == 3
    assert len(m["clampons"]) == 1
    assert m["clampons"][0]["height_m"] == 60
    # custom element has no ref; the wire keeps its ref
    assert m["elements"][0]["component_ref"] is None
    assert m["elements"][1]["component_ref"] == "test:wire"

    r = db_client.get(f"/v1/moorings/{mid}", headers=h)
    assert r.status_code == 200
    assert r.json()["elements"][2]["kind"] == "anchor"

    r = db_client.put(
        f"/v1/moorings/{mid}",
        json=_design(name="Renamed", elements=_design()["elements"][:2]),
        headers=h,
    )
    assert r.status_code == 200
    assert r.json()["name"] == "Renamed"
    assert len(r.json()["elements"]) == 2

    r = db_client.get("/v1/moorings", headers=h)
    assert r.status_code == 200
    rows = r.json()
    assert len(rows) == 1
    assert rows[0]["element_count"] == 2

    assert db_client.delete(f"/v1/moorings/{mid}", headers=h).status_code == 204
    assert db_client.get(f"/v1/moorings/{mid}", headers=h).status_code == 404


def test_analysis_snapshot_on_save(
    db_client: TestClient, db: Session, outbox: list[dict]
) -> None:
    h = _auth(db_client, outbox)
    payload = _design(
        elements=[
            {"name": "float", "kind": "float", "buoyancy_kg": 433, "length_m": 1.04},
            {"name": "anchor", "kind": "anchor", "buoyancy_kg": -915, "length_m": 0.35},
        ],
        clampons=[],
        analysis={
            "request": {"schema_version": "1"},
            "response": {
                "schema_version": "1",
                "submoor_version": "0.0.1",
                "kind": "static",
                "converged": True,
                "errors": [],
                "criteria_checks": [{"code": "blowdown", "passed": True}],
            },
        },
    )
    r = db_client.post("/v1/moorings", json=payload, headers=h)
    mid = r.json()["id"]

    r = db_client.get(f"/v1/moorings/{mid}/analyses", headers=h)
    assert r.status_code == 200
    hist = r.json()
    assert len(hist) == 1
    assert hist[0]["submoor_version"] == "0.0.1"
    assert hist[0]["passed"] is True


def test_a_mooring_is_private_to_its_owner(
    db_client: TestClient, db: Session, outbox: list[dict]
) -> None:
    alice = _auth(db_client, outbox, "alice@example.org")
    r = db_client.post("/v1/moorings", json=_design(), headers=alice)
    mid = r.json()["id"]

    bob = _auth(db_client, outbox, "bob@example.org")
    assert db_client.get(f"/v1/moorings/{mid}", headers=bob).status_code == 404
    assert db_client.put(f"/v1/moorings/{mid}", json=_design(), headers=bob).status_code == 404
    assert db_client.delete(f"/v1/moorings/{mid}", headers=bob).status_code == 404
    assert db_client.get("/v1/moorings", headers=bob).json() == []


def test_saving_requires_a_verified_account(
    db_client: TestClient, db: Session, outbox: list[dict]
) -> None:
    db_client.post("/v1/auth/register", json={"email": "pending@example.org", "password": PW})
    r = db_client.post(
        "/v1/auth/login", json={"email": "pending@example.org", "password": PW}
    )
    h = {"Authorization": f"Bearer {r.json()['token']}"}
    assert db_client.post("/v1/moorings", json=_design(), headers=h).status_code == 403
    assert db_client.get("/v1/moorings", headers=h).status_code == 403


def test_anonymous_cannot_list(db_client: TestClient, db: Session) -> None:
    assert db_client.get("/v1/moorings").status_code == 401
