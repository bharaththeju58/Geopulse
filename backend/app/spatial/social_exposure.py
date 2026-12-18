"""Pillar 1: Social Exposure Spatial Calculation (PostGIS).

Calculates:
  1. Number of building footprints intersecting the proposal geometry.
  2. Total overlapping building footprint area in square metres (EPSG:32643).
  3. Proportional population exposure across population_grids (if imported).

Labels all estimates as potentially affected / potentially exposed.
Never substitutes zero when population_grids is unavailable.
"""

from __future__ import annotations

import json
from typing import Any
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import GEOJSON_SRID, METRIC_SRID


def calculate_social_exposure(
    db: Session,
    proposal_geometry: dict[str, Any],
) -> dict[str, Any]:
    geom_json = json.dumps(proposal_geometry)

    # For transit LineString corridors without an explicit zone polygon, evaluate a 50m corridor footprint
    # so corridor building intersection checks remain meaningful, while Polygon proposals use exact intersection.
    building_sql = text(
        """
        WITH input_geom AS (
            SELECT ST_SetSRID(ST_GeomFromGeoJSON(:geom_json), :geojson_srid) AS g
        ),
        analysis_area AS (
            SELECT CASE
                WHEN GeometryType(g) IN ('LINESTRING', 'MULTILINESTRING')
                    THEN ST_Transform(ST_Buffer(ST_Transform(g, :metric_srid), 50), :geojson_srid)
                ELSE g
            END AS geom
            FROM input_geom
        )
        SELECT
            COUNT(DISTINCT b.id)::int AS affected_buildings,
            COALESCE(
                SUM(
                    ST_Area(
                        ST_Intersection(
                            ST_Transform(b.geom, :metric_srid),
                            ST_Transform(a.geom, :metric_srid)
                        )
                    )
                ),
                0.0
            )::double precision AS affected_building_area_sqm
        FROM buildings b
        CROSS JOIN analysis_area a
        WHERE ST_Intersects(b.geom, a.geom);
        """
    )

    building_row = db.execute(
        building_sql,
        {
            "geom_json": geom_json,
            "geojson_srid": GEOJSON_SRID,
            "metric_srid": METRIC_SRID,
        },
    ).mappings().one()

    affected_buildings = int(building_row["affected_buildings"])
    affected_area_sqm = round(float(building_row["affected_building_area_sqm"]), 2)

    # Check if population grid records are present before computing proportional overlap
    pop_count = int(db.execute(text("SELECT COUNT(*) FROM population_grids")).scalar() or 0)
    if pop_count == 0:
        return {
            "affected_buildings": affected_buildings,
            "estimated_population_exposure": None,
            "population_status": "unavailable",
            "affected_building_area_sqm": affected_area_sqm,
            "note": (
                "Building counts represent potentially affected footprints intersecting the proposal. "
                "Population exposure is unavailable because GHSL 2025 population data has not been imported."
            ),
        }

    pop_sql = text(
        """
        WITH input_geom AS (
            SELECT ST_SetSRID(ST_GeomFromGeoJSON(:geom_json), :geojson_srid) AS g
        ),
        analysis_area AS (
            SELECT CASE
                WHEN GeometryType(g) IN ('LINESTRING', 'MULTILINESTRING')
                    THEN ST_Transform(ST_Buffer(ST_Transform(g, :metric_srid), 50), :geojson_srid)
                ELSE g
            END AS geom
            FROM input_geom
        )
        SELECT COALESCE(
            SUM(
                p.population * (
                    ST_Area(
                        ST_Intersection(
                            ST_Transform(p.geom, :metric_srid),
                            ST_Transform(a.geom, :metric_srid)
                        )
                    )
                    / NULLIF(ST_Area(ST_Transform(p.geom, :metric_srid)), 0)
                )
            ),
            0.0
        )::double precision AS estimated_population_exposure
        FROM population_grids p
        CROSS JOIN analysis_area a
        WHERE ST_Intersects(p.geom, a.geom);
        """
    )

    est_pop = float(
        db.execute(
            pop_sql,
            {
                "geom_json": geom_json,
                "geojson_srid": GEOJSON_SRID,
                "metric_srid": METRIC_SRID,
            },
        ).scalar()
        or 0.0
    )

    return {
        "affected_buildings": affected_buildings,
        "estimated_population_exposure": round(est_pop, 1),
        "population_status": "available",
        "affected_building_area_sqm": affected_area_sqm,
        "note": (
            "Estimates indicate potentially affected building footprints and potentially exposed population "
            "via proportional grid overlap; they do not represent confirmed displacement or relocation."
        ),
    }

