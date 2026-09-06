"""Behavioural contract for `/v1/analyse`.

Invariant-based, not frozen-number (that comes with the golden-file harness in
`golden/`). These assert the shape and the physical sanity of the response so a
`submoor` bump that breaks the adapter mapping fails here, in this repo's CI,
not in the browser.
"""

from __future__ import annotations

import copy

from fastapi.testclient import TestClient


def _post(client: TestClient, req: dict) -> dict:
    r = client.post("/v1/analyse", json=req)
    assert r.status_code == 200, r.text
    return r.json()


def test_static_response_shape_and_sanity(client: TestClient, rover_request: dict) -> None:
    body = _post(client, rover_request)

    assert body["converged"] is True
    assert body["errors"] == []
    assert body["submoor_version"]

    s = body["summary"]
    assert 80 < s["mooring_length_m"] < 95
    assert s["water_depth_m"] == 120
    # net buoyancy above the anchor: big top float minus the string, still positive
    assert 200 < s["net_buoyancy_kg"] < 400
    # current pushes the top float DOWN from its at-rest height
    assert s["top_float_blowdown_m"] >= 0
    assert s["top_float_height_m"] <= s["top_float_height_neutral_m"] + 1e-6

    a = body["anchor"]
    assert a["total_tension_kg"] > 0
    assert a["weight_on_bottom_kg"] < 0  # anchor holds
    assert a["safe_wet_mass_kg"] > 0

    # elements: one per input element, top -> bottom, tension increases downward
    els = body["elements"]
    assert [e["index"] for e in els] == list(range(7))
    assert els[0]["name"] == "top float"
    assert els[-1]["tension_top_kg"] > els[0]["tension_top_kg"]

    # geometry arrays are all the same length
    g = body["geometry"]
    n = len(g["node_x"])
    assert n > 10
    assert all(len(g[k]) == n for k in g)


def test_zero_current_has_no_blowdown(client: TestClient, rover_request: dict) -> None:
    req = copy.deepcopy(rover_request)
    for p in req["flow"]["profiles"][0]["points"]:
        p["u_ms"] = 0.0
    body = _post(client, req)
    assert abs(body["summary"]["top_float_blowdown_m"]) < 0.05
    for e in body["elements"]:
        assert abs(e["excursion_m"]) < 1.0


def test_over_length_mooring_is_a_clean_error(client: TestClient, rover_request: dict) -> None:
    req = copy.deepcopy(rover_request)
    req["mooring"]["water_depth_m"] = 50  # shorter than the ~87 m mooring
    body = _post(client, req)  # still HTTP 200
    assert body["converged"] is False
    assert body["summary"] is None
    assert any(e["code"] == "MOORING_OVER_LENGTH" for e in body["errors"])


def test_no_top_float_is_flagged(client: TestClient, rover_request: dict) -> None:
    req = copy.deepcopy(rover_request)
    req["mooring"]["elements"][0]["buoyancy_kg"] = -50  # top element now sinks
    body = _post(client, req)
    assert any(e["code"] == "NO_TOP_FLOAT" for e in body["errors"])


def test_criteria_override_changes_the_threshold(client: TestClient, rover_request: dict) -> None:
    req = copy.deepcopy(rover_request)
    req["criteria"] = {"max_instrument_tilt_deg": 5.0}
    body = _post(client, req)
    tilt = next(c for c in body["criteria_checks"] if c["code"] == "instrument_tilt")
    assert tilt["threshold"] == 5.0


def test_clampon_is_carried_through(client: TestClient, rover_request: dict) -> None:
    req = copy.deepcopy(rover_request)
    req["mooring"]["clampons"] = [
        {"name": "T-chain logger", "kind": "instrument", "buoyancy_kg": -0.2,
         "length_m": 0.1, "height_m": 60.0, "width_m": 0.05, "drag": 1.3}
    ]
    body = _post(client, req)
    assert len(body["clampons"]) == 1
    assert body["clampons"][0]["name"] == "T-chain logger"
    assert 0 <= body["clampons"][0]["host_element_index"] < 7
