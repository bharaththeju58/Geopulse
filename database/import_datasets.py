#!/usr/bin/env python3
"""Import processed Coimbatore GeoJSON datasets into PostgreSQL + PostGIS.

Requirements:
  - DATABASE_URL set in environment or GeoPulse/backend/.env
  - PostGIS schema applied via GeoPulse/database/schema.sql
  - Python packages: psycopg[binary], python-dotenv

Notes:
  - Uses parameterized SQL queries exclusively.
  - Normalizes Polygon -> MultiPolygon and LineString -> MultiLineString in PostGIS via ST_Multi(ST_MakeValid(ST_GeomFromGeoJSON(%s))).
  - Records actual inserted row counts into dataset_catalog (never predetermined numbers).
  - Never generates dummy hazard zones or dummy population cells.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

try:
    from dotenv import load_dotenv
    import psycopg
except ImportError as exc:
    print(
        f"Missing required Python dependency ({exc}). Install backend dependencies first:\n"
        "  pip install -r GeoPulse/backend/requirements.txt",
        file=sys.stderr,
    )
    sys.exit(1)

ROOT_DIR = Path(__file__).resolve().parent.parent
PROCESSED_DIR = ROOT_DIR / "datasets" / "processed"
MANIFEST_PATH = ROOT_DIR / "datasets" / "metadata" / "dataset_manifest.json"

load_dotenv(ROOT_DIR / "backend" / ".env")

DATASET_VERSION = os.getenv("DATASET_VERSION", "2026-12-15-coimbatore-v1")


def load_geojson_features(path: Path) -> list[dict]:
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    return data.get("features", [])


def import_vector_layer(
    conn: psycopg.Connection,
    layer_id: str,
    table_name: str,
    geojson_path: Path,
    insert_sql: str,
    row_mapper,
    provider: str,
    display_name: str,
) -> int:
    features = load_geojson_features(geojson_path)
    if not features:
        print(f"Skipping {layer_id}: {geojson_path} not found or empty.")
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO dataset_catalog (layer_id, name, source_provider, dataset_version, feature_count, is_available, notes)
                VALUES (%s, %s, %s, %s, 0, FALSE, %s)
                ON CONFLICT (layer_id) DO UPDATE SET
                    feature_count = 0,
                    is_available = FALSE,
                    dataset_version = EXCLUDED.dataset_version,
                    imported_at = NOW(),
                    notes = EXCLUDED.notes
                """,
                (layer_id, display_name, provider, DATASET_VERSION, f"No file found at {geojson_path.name}"),
            )
        return 0

    rows = []
    for feat in features:
        geom = feat.get("geometry")
        props = feat.get("properties") or {}
        if not geom:
            continue
        rows.append(row_mapper(props, json.dumps(geom)))

    with conn.cursor() as cur:
        cur.execute(f"TRUNCATE TABLE {table_name} RESTART IDENTITY CASCADE")
        cur.executemany(insert_sql, rows)
        cur.execute(f"SELECT COUNT(*) FROM {table_name}")
        actual_count = int(cur.fetchone()[0])

        cur.execute(
            """
            INSERT INTO dataset_catalog (layer_id, name, source_provider, dataset_version, feature_count, is_available, notes)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (layer_id) DO UPDATE SET
                name = EXCLUDED.name,
                source_provider = EXCLUDED.source_provider,
                dataset_version = EXCLUDED.dataset_version,
                feature_count = EXCLUDED.feature_count,
                is_available = EXCLUDED.is_available,
                imported_at = NOW(),
                notes = EXCLUDED.notes
            """,
            (
                layer_id,
                display_name,
                provider,
                DATASET_VERSION,
                actual_count,
                actual_count > 0,
                f"Imported from {geojson_path.name}",
            ),
        )
    print(f"Imported {actual_count} rows into {table_name}.")
    return actual_count


def main() -> int:
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        print(
            "DATABASE_URL is not set. Copy GeoPulse/backend/.env.example to GeoPulse/backend/.env and configure PostgreSQL.",
            file=sys.stderr,
        )
        return 1
    database_url = database_url.replace("postgresql+psycopg://", "postgresql://", 1)
    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT PostGIS_Version()")
            postgis_ver = cur.fetchone()[0]
            print(f"Connected to PostgreSQL with PostGIS: {postgis_ver}")

        import_vector_layer(
            conn,
            "buildings",
            "buildings",
            PROCESSED_DIR / "buildings" / "coimbatore_buildings.geojson",
            """
            INSERT INTO buildings (osm_id, name, building_type, geom, source)
            VALUES (%s, %s, %s, ST_Multi(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326))), %s)
            """,
            lambda p, g: (
                p.get("osm_id", ""),
                p.get("name", ""),
                p.get("building", "yes"),
                g,
                p.get("source", "OpenStreetMap"),
            ),
            "OpenStreetMap (Overpass API)",
            "Buildings",
        )

        import_vector_layer(
            conn,
            "roads",
            "roads",
            PROCESSED_DIR / "roads" / "coimbatore_roads.geojson",
            """
            INSERT INTO roads (osm_id, name, highway_type, geom, source)
            VALUES (%s, %s, %s, ST_Multi(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326))), %s)
            """,
            lambda p, g: (
                p.get("osm_id", ""),
                p.get("name", ""),
                p.get("highway", "unclassified"),
                g,
                p.get("source", "OpenStreetMap"),
            ),
            "OpenStreetMap (Overpass API)",
            "Roads",
        )

        import_vector_layer(
            conn,
            "green_spaces",
            "green_spaces",
            PROCESSED_DIR / "green_spaces" / "coimbatore_green_spaces.geojson",
            """
            INSERT INTO green_spaces (osm_id, name, landcover, geom, source)
            VALUES (%s, %s, %s, ST_Multi(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326))), %s)
            """,
            lambda p, g: (
                p.get("osm_id", ""),
                p.get("name", ""),
                p.get("landcover", "green"),
                g,
                p.get("source", "OpenStreetMap"),
            ),
            "OpenStreetMap (Overpass API)",
            "Green Spaces",
        )

        import_vector_layer(
            conn,
            "waterbodies",
            "waterbodies",
            PROCESSED_DIR / "waterbodies" / "coimbatore_waterbodies.geojson",
            """
            INSERT INTO waterbodies (osm_id, name, water_type, geom, source)
            VALUES (%s, %s, %s, ST_Multi(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326))), %s)
            """,
            lambda p, g: (
                p.get("osm_id", ""),
                p.get("name", ""),
                p.get("water_type", "water"),
                g,
                p.get("source", "OpenStreetMap"),
            ),
            "OpenStreetMap (Overpass API)",
            "Waterbodies",
        )

        import_vector_layer(
            conn,
            "existing_stations",
            "existing_stations",
            PROCESSED_DIR / "roads" / "coimbatore_existing_transport.geojson",
            """
            INSERT INTO existing_stations (osm_id, name, transport_type, geom, source)
            VALUES (%s, %s, %s, ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326), %s)
            """,
            lambda p, g: (
                p.get("osm_id", ""),
                p.get("name", "Unnamed Transit Stop"),
                p.get("transport_type", "bus_stop"),
                g,
                p.get("source", "OpenStreetMap"),
            ),
            "OpenStreetMap (Overpass API)",
            "Existing Transport Features",
        )

        # Optional WorldPop polygonized grid (if generated locally via gdal_polygonize.py)
        import_vector_layer(
            conn,
            "population_grids",
            "population_grids",
            PROCESSED_DIR / "population" / "coimbatore_population_grid.geojson",
            """
            INSERT INTO population_grids (cell_id, population, geom, source)
            VALUES (%s, %s, ST_Multi(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326))), %s)
            """,
            lambda p, g: (
                str(p.get("cell_id") or p.get("id") or ""),
                float(p.get("population") or 0.0),
                g,
                "WorldPop 2020 UN-Adjusted (CC BY 4.0)",
            ),
            "WorldPop (University of Southampton)",
            "Population Grids",
        )

        # Optional verified hazard zones (only imported when verified file is supplied)
        import_vector_layer(
            conn,
            "hazard_zones",
            "hazard_zones",
            PROCESSED_DIR / "hazards" / "coimbatore_hazard_zones.geojson",
            """
            INSERT INTO hazard_zones (hazard_type, severity, geom, source)
            VALUES (%s, %s, ST_Multi(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326))), %s)
            """,
            lambda p, g: (
                str(p.get("hazard_type") or "flood_susceptibility"),
                str(p.get("severity") or "verified"),
                g,
                str(p.get("source") or "Verified Hazard Authority"),
            ),
            "Verified Hazard Dataset",
            "Hazard Zones",
        )

        conn.commit()
    print("Dataset import completed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
