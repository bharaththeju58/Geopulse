"""Integration test suite for FastAPI + PostGIS (run with pytest when PostgreSQL/PostGIS & pip dependencies are installed)."""

from __future__ import annotations

import os
import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    return TestClient(app)


def test_health_endpoint(client: TestClient):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert "database_connected" in body


def test_scenarios_endpoints(client: TestClient):
    resp = client.get("/api/scenarios")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["scenarios"]) == 3

    detail = client.get("/api/scenarios/scenario-1")
    assert detail.status_code == 200
    assert detail.json()["id"] == "scenario-1"


def test_rejects_invalid_proposal_geojson(client: TestClient):
    resp = client.post(
        "/api/proposals",
        json={
            "name": "Invalid Proposal",
            "proposal_type": "development_zone",
            "geometry": {"type": "Polygon", "coordinates": []},
            "station_locations": [],
        },
    )
    assert resp.status_code == 422


@pytest.mark.skipif(
    not os.getenv("RUN_DB_TESTS"),
    reason="Set RUN_DB_TESTS=1 with PostgreSQL/PostGIS active to execute database spatial tests.",
)
def test_proposal_save_simulate_and_compare_end_to_end(client: TestClient):
    p1 = client.post(
        "/api/proposals",
        json={
            "name": "Test Plan A",
            "proposal_type": "development_zone",
            "geometry": {
                "type": "Polygon",
                "coordinates": [
                    [
                        [76.9585, 11.0068],
                        [76.9642, 11.0068],
                        [76.9642, 11.0112],
                        [76.9585, 11.0112],
                        [76.9585, 11.0068],
                    ]
                ],
            },
            "station_locations": [{"name": "Test Stn A", "coordinates": [76.961, 11.009]}],
        },
    )
    assert p1.status_code == 201
    p1_id = p1.json()["id"]

    sim1 = client.post("/api/simulate", json={"proposal_id": p1_id})
    assert sim1.status_code == 200
    sim1_body = sim1.json()
    assert "social" in sim1_body
    assert "mobility" in sim1_body
    assert "environment" in sim1_body
    assert "hazards" in sim1_body
    assert sim1_body["mobility"]["buffer_distance_m"] == 500
