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


def test_analyse_is_wired_but_not_implemented(client: TestClient) -> None:
    # valid minimal request -> passes Pydantic -> adapter NotImplementedError -> 501
    req = {
        "mooring": {
            "water_depth_m": 100,
            "elements": [
                {"name": "float", "kind": "float", "buoyancy_kg": 100, "length_m": 1},
                {"name": "anchor", "kind": "anchor", "buoyancy_kg": -500, "length_m": 0.5},
            ],
        },
        "flow": {
            "kind": "static",
            "profiles": [{"points": [{"z_m": 100}, {"z_m": 0}]}],
        },
    }
    r = client.post("/v1/analyse", json=req)
    assert r.status_code == 501


def test_analyse_rejects_malformed_request(client: TestClient) -> None:
    r = client.post("/v1/analyse", json={"mooring": {"water_depth_m": -5, "elements": []}})
    assert r.status_code == 422
