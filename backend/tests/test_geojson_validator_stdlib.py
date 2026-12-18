from __future__ import annotations

import os
import sys
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

# Stub dotenv if unavailable in bare container Python environment
try:
    import dotenv  # noqa: F401
except ImportError:
    import types

    dummy_dotenv = types.ModuleType("dotenv")
    dummy_dotenv.load_dotenv = lambda *args, **kwargs: None  # type: ignore[attr-defined]
    sys.modules["dotenv"] = dummy_dotenv

from app.services.comparison_service import compare_simulations  # noqa: E402
from app.services.scenario_service import get_scenario_by_id, list_scenarios  # noqa: E402
from app.spatial.geojson_validator import (  # noqa: E402
    GeoJSONValidationError,
    validate_geojson_geometry,
    validate_station_coordinates,
)


class GeoJSONValidatorTests(unittest.TestCase):
    def test_valid_coimbatore_polygon(self):
        poly = {
            "type": "Polygon",
            "coordinates": [
                [
                    [76.955, 11.002],
                    [76.962, 11.002],
                    [76.962, 11.008],
                    [76.955, 11.008],
                    [76.955, 11.002],
                ]
            ],
        }
        result = validate_geojson_geometry(poly)
        self.assertEqual(result["type"], "Polygon")

    def test_rejects_empty_geometry(self):
        with self.assertRaises(GeoJSONValidationError):
            validate_geojson_geometry({"type": "Polygon", "coordinates": []})

    def test_rejects_unsupported_type(self):
        with self.assertRaises(GeoJSONValidationError):
            validate_geojson_geometry({"type": "GeometryCollection", "coordinates": [76.95, 11.01]})

    def test_rejects_lat_lng_swapped_outside_extent(self):
        # Swapped [lat, lng] puts longitude=11.01, latitude=76.95 (outside Coimbatore and wrong order)
        with self.assertRaises(GeoJSONValidationError):
            validate_geojson_geometry({"type": "Point", "coordinates": [11.01, 76.95]})

    def test_rejects_self_intersecting_bowtie_polygon(self):
        bowtie = {
            "type": "Polygon",
            "coordinates": [
                [
                    [76.95, 11.00],
                    [76.96, 11.01],
                    [76.96, 11.00],
                    [76.95, 11.01],
                    [76.95, 11.00],
                ]
            ],
        }
        with self.assertRaises(GeoJSONValidationError):
            validate_geojson_geometry(bowtie)

    def test_validates_stations(self):
        stations = validate_station_coordinates(
            [{"name": "Station A", "coordinates": [76.961, 11.012]}]
        )
        self.assertEqual(len(stations), 1)
        self.assertEqual(stations[0]["name"], "Station A")


class ComparisonAndScenarioTests(unittest.TestCase):
    def test_scenarios_load_from_versioned_json(self):
        scenarios = list_scenarios()
        self.assertEqual(len(scenarios), 3)
        s1 = get_scenario_by_id("scenario-1")
        self.assertIsNotNone(s1)
        self.assertEqual(s1["plan_a"]["geometry"]["type"], "LineString")

    def test_comparison_preserves_unavailable_hazards_and_zero_division(self):
        plan_a = {
            "proposal_id": "a",
            "proposal_name": "Plan A",
            "social": {
                "affected_buildings": 10,
                "estimated_population_exposure": None,
                "population_status": "unavailable",
                "affected_building_area_sqm": 1200.0,
            },
            "mobility": {
                "population_near_proposed_stations": None,
                "population_near_existing_stations": None,
                "net_accessibility_gain": None,
            },
            "environment": {
                "green_area_overlap_sqm": 0.0,
                "green_area_affected_percentage": 0.0,
                "nearest_waterbody_distance_m": 120.0,
            },
            "hazards": {"status": "unavailable", "reason": "No verified hazard dataset available"},
        }
        plan_b = {
            "proposal_id": "b",
            "proposal_name": "Plan B",
            "social": {
                "affected_buildings": 4,
                "estimated_population_exposure": None,
                "population_status": "unavailable",
                "affected_building_area_sqm": 500.0,
            },
            "mobility": {
                "population_near_proposed_stations": None,
                "population_near_existing_stations": None,
                "net_accessibility_gain": None,
            },
            "environment": {
                "green_area_overlap_sqm": 450.0,
                "green_area_affected_percentage": 1.2,
                "nearest_waterbody_distance_m": 450.0,
            },
            "hazards": {"status": "unavailable", "reason": "No verified hazard dataset available"},
        }
        comp = compare_simulations(plan_a, plan_b)
        self.assertIn("metrics", comp)
        hazard_metric = next(m for m in comp["metrics"] if m["key"] == "hazard_affected_area_sqm")
        self.assertIsNone(hazard_metric["plan_a"])
        self.assertIsNone(hazard_metric["plan_b"])
        self.assertTrue(len(comp["interpretation"]["trade_offs"]) >= 1)


if __name__ == "__main__":
    unittest.main()
