"""Skeleton smoke tests — no database required."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_healthz(client: TestClient) -> None:
    r = client.get("/healthz")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_meta(client: TestClient) -> None:
    r = client.get("/v1/meta")
    assert r.status_code == 200
    body = r.json()
    assert body["contract_version"] == "1"
    assert "submoor_version" in body


def test_openapi_schema_builds(client: TestClient) -> None:
    r = client.get("/openapi.json")
    assert r.status_code == 200
    paths = r.json()["paths"]
    for p in ("/v1/analyse", "/v1/components", "/v1/auth/register", "/v1/moorings"):
        assert p in paths


def test_analyse_static_runs(client: TestClient, rover_request: dict) -> None:
    r = client.post("/v1/analyse", json=rover_request)
    assert r.status_code == 200
    body = r.json()
    assert body["schema_version"] == "1"
    assert body["converged"] is True
    assert body["kind"] == "static"
    assert body["summary"] is not None
    assert body["anchor"]["total_tension_kg"] > 0
    assert len(body["elements"]) == 7
    assert body["geometry"] is not None and len(body["geometry"]["node_x"]) > 10
    # the four criteria checks are always present
    codes = {c["code"] for c in body["criteria_checks"]}
    assert codes == {"blowdown", "instrument_tilt", "line_tension", "anchor_holding"}


def test_analyse_rejects_malformed_request(client: TestClient) -> None:
    r = client.post("/v1/analyse", json={"mooring": {"water_depth_m": -5, "elements": []}})
    assert r.status_code == 422
