"""Pillar 3: Environmental Impact Spatial Calculation (PostGIS).

Calculates:
  1. Unioned green-space overlap area in square metres (avoiding double counting).
  2. Percentage of total available green-space area in the study extent affected.
  3. Separate nearest-distance proximity to mapped waterbodies as an environmental sensitivity indicator.

Waterbody proximity is never classified automatically as flood risk.
"""

from __future__ import annotations

import json
from typing import Any
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import GEOJSON_SRID, METRIC_SRID


def calculate_environmental_impact(
    db: Session,
    proposal_geometry: dict[str, Any],
) -> dict[str, Any]:
    geom_json = json.dumps(proposal_geometry)

    green_sql = text(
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
        ),
        total_green AS (
            SELECT COALESCE(ST_Area(ST_Union(ST_Transform(geom, :metric_srid))), 0.0) AS total_sqm
            FROM green_spaces
        ),
        overlap_green AS (
            SELECT COALESCE(
                ST_Area(
                    ST_Union(
                        ST_Intersection(
                            ST_Transform(gs.geom, :metric_srid),
                            ST_Transform(a.geom, :metric_srid)
                        )
                    )
                ),
                0.0
            ) AS overlap_sqm
            FROM green_spaces gs
            CROSS JOIN analysis_area a
            WHERE ST_Intersects(gs.geom, a.geom)
        )
        SELECT
            (SELECT overlap_sqm FROM overlap_green)::double precision AS overlap_sqm,
            (SELECT total_sqm FROM total_green)::double precision AS total_sqm;
        """
    )

    green_row = db.execute(
        green_sql,
        {
            "geom_json": geom_json,
            "geojson_srid": GEOJSON_SRID,
            "metric_srid": METRIC_SRID,
        },
    ).mappings().one()

    overlap_sqm = round(float(green_row["overlap_sqm"]), 2)
    total_green_sqm = round(float(green_row["total_sqm"]), 2)
    pct_affected = (
        round((overlap_sqm / total_green_sqm) * 100.0, 2) if total_green_sqm > 0 else 0.0
    )

    # Separate waterbody proximity sensitivity indicator
    water_sql = text(
        """
        SELECT MIN(
            ST_Distance(
                ST_Transform(w.geom, :metric_srid),
                ST_Transform(ST_SetSRID(ST_GeomFromGeoJSON(:geom_json), :geojson_srid), :metric_srid)
            )
        )::double precision AS min_dist_m
        FROM waterbodies w;
        """
    )
    min_water_dist = db.execute(
        water_sql,
        {
            "geom_json": geom_json,
            "geojson_srid": GEOJSON_SRID,
            "metric_srid": METRIC_SRID,
        },
    ).scalar()

    nearest_m = round(float(min_water_dist), 1) if min_water_dist is not None else None
    if nearest_m is None:
        water_note = "No mapped waterbody polygons found in database."
    elif nearest_m == 0.0:
        water_note = (
            "Proposal intersects a mapped OSM waterbody polygon (0 m distance). "
            "Reported as ecological/riparian sensitivity only, not confirmed flood hazard."
        )
    else:
        water_note = (
            f"Nearest mapped waterbody lies approximately {nearest_m} m away (EPSG:32643). "
            "Reported as environmental sensitivity only; does not constitute flood risk exposure."
        )

    return {
        "green_area_overlap_sqm": overlap_sqm,
        "green_area_affected_percentage": pct_affected,
        "total_study_green_area_sqm": total_green_sqm,
        "nearest_waterbody_distance_m": nearest_m,
        "waterbody_sensitivity_note": water_note,
    }
