"""Pillar 4: Natural Hazard Vulnerability Spatial Calculation (PostGIS).

Evaluates overlap against verified hazard_zones polygons ONLY when verified data exists.
If no verified hazard dataset is present, returns status='unavailable' and never substitutes 0.
"""

from __future__ import annotations

import json
from typing import Any
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import GEOJSON_SRID, METRIC_SRID


def calculate_hazard_vulnerability(
    db: Session,
    proposal_geometry: dict[str, Any],
) -> dict[str, Any]:
    hazard_count = int(db.execute(text("SELECT COUNT(*) FROM hazard_zones")).scalar() or 0)

    if hazard_count == 0:
        return {
            "status": "unavailable",
            "hazard_type": None,
            "affected_area_sqm": None,
            "reason": "No verified hazard dataset available",
        }

    geom_json = json.dumps(proposal_geometry)
    sql = text(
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
            COALESCE(STRING_AGG(DISTINCT hz.hazard_type, ', '), 'none') AS hazard_types,
            COALESCE(
                ST_Area(
                    ST_Union(
                        ST_Intersection(
                            ST_Transform(hz.geom, :metric_srid),
                            ST_Transform(a.geom, :metric_srid)
                        )
                    )
                ),
                0.0
            )::double precision AS affected_area_sqm
        FROM hazard_zones hz
        CROSS JOIN analysis_area a
        WHERE ST_Intersects(hz.geom, a.geom);
        """
    )

    row = db.execute(
        sql,
        {
            "geom_json": geom_json,
            "geojson_srid": GEOJSON_SRID,
            "metric_srid": METRIC_SRID,
        },
    ).mappings().one()

    affected_sqm = round(float(row["affected_area_sqm"]), 2)
    return {
        "status": "available",
        "hazard_type": str(row["hazard_types"]),
        "affected_area_sqm": affected_sqm,
        "reason": "Calculated against verified hazard_zones polygons in EPSG:32643.",
    }
