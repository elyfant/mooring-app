from __future__ import annotations

import copy

import pytest
from fastapi.testclient import TestClient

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


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def rover_request() -> dict:
    return copy.deepcopy(_ROVER_REQUEST)
