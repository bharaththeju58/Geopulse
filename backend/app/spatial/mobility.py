"""Pillar 2: Mobility and Accessibility Spatial Calculation (PostGIS).

Calculates:
  1. Estimated population within 500 metres of proposed transit stations (deduplicated union).
  2. Estimated population already within 500 metres of existing transit stations (deduplicated union).
  3. Net additional population gaining proximity-based accessibility beyond existing coverage.

Explicitly uses ST_Buffer in EPSG:32643 (metres) and ST_Union to avoid double-counting.
Represents 500m proximity-based accessibility only, not pedestrian walking-network routing.
"""

from __future__ import annotations

import json
from typing import Any
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import GEOJSON_SRID, METRIC_SRID, MOBILITY_BUFFER_METRES


def calculate_mobility_accessibility(
    db: Session,
    station_locations: list[dict[str, Any]],
) -> dict[str, Any]:
    existing_count = int(db.execute(text("SELECT COUNT(*) FROM existing_stations")).scalar() or 0)
    proposed_count = len(station_locations)
    pop_count = int(db.execute(text("SELECT COUNT(*) FROM population_grids")).scalar() or 0)

    if pop_count == 0:
        return {
            "population_near_proposed_stations": None,
            "population_near_existing_stations": None,
            "net_accessibility_gain": None,
            "population_status": "unavailable",
            "buffer_distance_m": int(MOBILITY_BUFFER_METRES),
            "proposed_station_count": proposed_count,
            "existing_station_count_in_study": existing_count,
            "note": (
                "500m proximity buffer estimate is unavailable because GHSL 2025 population_grids "
                "have not been imported yet."
            ),
        }

    # Population data may be available even when this proposal has no proposed
    # stations (for example, a residential development polygon). In that case,
    # report station-based population metrics as unavailable, not a misleading 0.
    if proposed_count == 0:
        return {
            "population_near_proposed_stations": None,
            "population_near_existing_stations": None,
            "net_accessibility_gain": None,
            "population_status": "available",
            "buffer_distance_m": int(MOBILITY_BUFFER_METRES),
            "proposed_station_count": 0,
            "existing_station_count_in_study": existing_count,
            "note": (
                "GHSL 2025 population data is available, but this proposal has no proposed station points. "
                "Station-based mobility population metrics are therefore not applicable. "
                "For development-only plans, use the social exposure population metric instead."
            ),
        }

    # Build MultiPoint GeoJSON for proposed stations (empty MultiPoint if none supplied)
    proposed_multipoint_json = json.dumps(
        {
            "type": "MultiPoint",
            "coordinates": [st["coordinates"] for st in station_locations],
        }
    )

    sql = text(
        """
        WITH existing_union AS (
            SELECT ST_Union(
                ST_Buffer(ST_Transform(geom, :metric_srid), :buffer_m)
            ) AS geom
            FROM existing_stations
        ),
        proposed_union AS (
            SELECT CASE
                WHEN :proposed_count > 0 THEN
                    ST_Union(
                        ST_Buffer(
                            ST_Transform((dp).geom, :metric_srid),
                            :buffer_m
                        )
                    )
                ELSE NULL::geometry
            END AS geom
            FROM (
                SELECT ST_Dump(ST_SetSRID(ST_GeomFromGeoJSON(:proposed_mp), :geojson_srid)) AS dp
            ) pts
        ),
        combined_union AS (
            SELECT CASE
                WHEN e.geom IS NOT NULL AND p.geom IS NOT NULL THEN ST_Union(e.geom, p.geom)
                WHEN p.geom IS NOT NULL THEN p.geom
                ELSE e.geom
            END AS geom
            FROM existing_union e
            CROSS JOIN proposed_union p
        ),
        existing_pop AS (
            SELECT COALESCE(
                SUM(
                    pg.population * (
                        ST_Area(ST_Intersection(ST_Transform(pg.geom, :metric_srid), eu.geom))
                        / NULLIF(ST_Area(ST_Transform(pg.geom, :metric_srid)), 0)
                    )
                ),
                0.0
            ) AS val
            FROM population_grids pg
            CROSS JOIN existing_union eu
            WHERE eu.geom IS NOT NULL
              AND ST_Intersects(ST_Transform(pg.geom, :metric_srid), eu.geom)
        ),
        proposed_pop AS (
            SELECT COALESCE(
                SUM(
                    pg.population * (
                        ST_Area(ST_Intersection(ST_Transform(pg.geom, :metric_srid), pu.geom))
                        / NULLIF(ST_Area(ST_Transform(pg.geom, :metric_srid)), 0)
                    )
                ),
                0.0
            ) AS val
            FROM population_grids pg
            CROSS JOIN proposed_union pu
            WHERE pu.geom IS NOT NULL
              AND ST_Intersects(ST_Transform(pg.geom, :metric_srid), pu.geom)
        ),
        combined_pop AS (
            SELECT COALESCE(
                SUM(
                    pg.population * (
                        ST_Area(ST_Intersection(ST_Transform(pg.geom, :metric_srid), cu.geom))
                        / NULLIF(ST_Area(ST_Transform(pg.geom, :metric_srid)), 0)
                    )
                ),
                0.0
            ) AS val
            FROM population_grids pg
            CROSS JOIN combined_union cu
            WHERE cu.geom IS NOT NULL
              AND ST_Intersects(ST_Transform(pg.geom, :metric_srid), cu.geom)
        )
        SELECT
            (SELECT val FROM proposed_pop) AS pop_proposed,
            (SELECT val FROM existing_pop) AS pop_existing,
            GREATEST(0.0, (SELECT val FROM combined_pop) - (SELECT val FROM existing_pop)) AS net_gain;
        """
    )

    row = db.execute(
        sql,
        {
            "metric_srid": METRIC_SRID,
            "geojson_srid": GEOJSON_SRID,
            "buffer_m": MOBILITY_BUFFER_METRES,
            "proposed_count": proposed_count,
            "proposed_mp": proposed_multipoint_json,
        },
    ).mappings().one()

    return {
        "population_near_proposed_stations": round(float(row["pop_proposed"]), 1),
        "population_near_existing_stations": round(float(row["pop_existing"]), 1),
        "net_accessibility_gain": round(float(row["net_gain"]), 1),
        "population_status": "available",
        "buffer_distance_m": int(MOBILITY_BUFFER_METRES),
        "proposed_station_count": proposed_count,
        "existing_station_count_in_study": existing_count,
        "note": (
            "500-metre Euclidean proximity estimate using ST_Union deduplicated buffers in EPSG:32643. "
            "Does not represent pedestrian network travel time or street-route walking distance."
        ),
    }


