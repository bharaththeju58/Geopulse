from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

import geopandas as gpd
import pandas as pd
import psycopg
from dotenv import load_dotenv
from psycopg import sql
from shapely.geometry import mapping


ROOT = Path(__file__).resolve().parent.parent
BACKEND_ENV = ROOT / "backend" / ".env"
DATA_DIR = ROOT / "datasets" / "processed"

DATASETS = [
    {
        "table": "buildings",
        "file": DATA_DIR / "buildings" / "coimbatore_district_buildings_from_pbf.geojson",
        "type_column": "building_type",
        "geometry_extract": 3,  # polygon
        "layer_name": "Coimbatore District Buildings",
        "type_fields": ["building", "type"],
        "fallback_type": "yes",
    },
    {
        "table": "roads",
        "file": DATA_DIR / "roads" / "coimbatore_district_roads_from_pbf.geojson",
        "type_column": "highway_type",
        "geometry_extract": 2,  # line
        "layer_name": "Coimbatore District Roads",
        "type_fields": ["highway"],
        "fallback_type": "unclassified",
    },
    {
        "table": "green_spaces",
        "file": DATA_DIR / "green_spaces" / "coimbatore_district_green_spaces_from_pbf.geojson",
        "type_column": "landcover",
        "geometry_extract": 3,  # polygon
        "layer_name": "Coimbatore District Green Spaces",
        "type_fields": ["natural", "landuse", "leisure", "sport"],
        "fallback_type": "green",
    },
    {
        "table": "waterbodies",
        "file": DATA_DIR / "waterbodies" / "coimbatore_district_waterbodies_from_pbf.geojson",
        "type_column": "water_type",
        "geometry_extract": 3,  # polygon
        "layer_name": "Coimbatore District Waterbodies",
        "type_fields": ["natural", "water", "landuse"],
        "fallback_type": "water",
    },
]

SOURCE = "Geofabrik OSM India extract (2026-12-16)"


def scalar_text(value):
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    value = str(value).strip()
    return value or None


def normalized_osm_id(row, table):
    if table == "roads":
        raw_id = scalar_text(row.get("osm_id"))
        return f"way/{raw_id}" if raw_id else None

    way_id = scalar_text(row.get("osm_way_id"))
    if way_id:
        return f"way/{way_id}"

    relation_id = scalar_text(row.get("osm_id"))
    if relation_id:
        return f"relation/{relation_id}"

    return None


def first_tag(row, fields, fallback):
    for field in fields:
        value = scalar_text(row.get(field))
        if value:
            return value[:255]
    return fallback


def import_one(cur, config):
    path = config["file"]
    if not path.is_file():
        raise FileNotFoundError(f"Dataset file not found: {path}")

    print(f"\nReading {config['table']}: {path.name}", flush=True)
    frame = gpd.read_file(path)

    if frame.empty:
        raise RuntimeError(f"{path.name} contains no features.")

    if frame.crs is None:
        raise RuntimeError(f"{path.name} has no CRS; refusing to guess its coordinate system.")

    if frame.crs.to_epsg() != 4326:
        frame = frame.to_crs(epsg=4326)

    geometry_column = frame.geometry.name
    seen_ids = set()
    staged = 0
    skipped_no_id = 0
    skipped_duplicate_in_file = 0
    skipped_bad_geometry = 0

    cur.execute("""
        CREATE TEMP TABLE IF NOT EXISTS district_stage (
            osm_id text NOT NULL,
            name text,
            feature_type text NOT NULL,
            geom_json text NOT NULL
        ) ON COMMIT DROP
    """)
    cur.execute("TRUNCATE TABLE district_stage")

    print(f"Preparing {len(frame):,} features...", flush=True)

    with cur.copy("""
        COPY district_stage (osm_id, name, feature_type, geom_json)
        FROM STDIN
    """) as copy:
        for _, row in frame.iterrows():
            osm_id = normalized_osm_id(row, config["table"])
            if not osm_id:
                skipped_no_id += 1
                continue

            if osm_id in seen_ids:
                skipped_duplicate_in_file += 1
                continue
            seen_ids.add(osm_id)

            geom = row[geometry_column]
            if geom is None or geom.is_empty:
                skipped_bad_geometry += 1
                continue

            try:
                geom_json = json.dumps(mapping(geom), separators=(",", ":"))
            except (TypeError, ValueError):
                skipped_bad_geometry += 1
                continue

            name = scalar_text(row.get("name"))
            feature_type = first_tag(
                row, config["type_fields"], config["fallback_type"]
            )
            copy.write_row((osm_id, name, feature_type, geom_json))
            staged += 1

    print(
        f"Staged: {staged:,}; missing IDs: {skipped_no_id:,}; "
        f"duplicate IDs in file: {skipped_duplicate_in_file:,}; "
        f"empty/invalid source geometry: {skipped_bad_geometry:,}",
        flush=True,
    )

    target = sql.Identifier(config["table"])
    type_column = sql.Identifier(config["type_column"])

    insert_query = sql.SQL("""
        WITH valid AS (
            SELECT
                osm_id,
                name,
                feature_type,
                ST_Multi(
                    ST_CollectionExtract(
                        ST_MakeValid(
                            ST_SetSRID(ST_GeomFromGeoJSON(geom_json), 4326)
                        ),
                        %s
                    )
                ) AS geom
            FROM district_stage
        )
        INSERT INTO {target} (osm_id, name, {type_column}, geom, source)
        SELECT v.osm_id, v.name, v.feature_type, v.geom, %s
        FROM valid AS v
        WHERE v.geom IS NOT NULL
          AND NOT ST_IsEmpty(v.geom)
          AND NOT EXISTS (
              SELECT 1
              FROM {target} AS existing
              WHERE existing.osm_id = v.osm_id
          )
    """).format(target=target, type_column=type_column)

    cur.execute(insert_query, (config["geometry_extract"], SOURCE))
    inserted = cur.rowcount

    cur.execute(sql.SQL("SELECT COUNT(*) FROM {}").format(target))
    total = cur.fetchone()[0]

    print(
        f"Inserted new: {inserted:,}; already-existing IDs skipped; "
        f"table total now: {total:,}",
        flush=True,
    )

    return inserted, total


def main():
    parser = argparse.ArgumentParser(
        description="Safely append Coimbatore district OSM features to GeoPulse."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Process and validate all data, then roll back without saving changes.",
    )
    args = parser.parse_args()

    load_dotenv(BACKEND_ENV)
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise RuntimeError(f"DATABASE_URL not found in {BACKEND_ENV}")

    # Convert SQLAlchemy-style URL to a psycopg-compatible URL.
    if database_url.startswith("postgresql+psycopg://"):
        database_url = database_url.replace(
            "postgresql+psycopg://", "postgresql://", 1
        )

    totals = {}

    conn = psycopg.connect(database_url)
    try:
        with conn.cursor() as cur:
            # Confirm expected target columns before any insert.
            expected = {
                "buildings": {"osm_id", "name", "building_type", "geom", "source"},
                "roads": {"osm_id", "name", "highway_type", "geom", "source"},
                "green_spaces": {"osm_id", "name", "landcover", "geom", "source"},
                "waterbodies": {"osm_id", "name", "water_type", "geom", "source"},
            }

            for table, required_columns in expected.items():
                cur.execute("""
                    SELECT column_name
                    FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = %s
                """, (table,))
                actual = {row[0] for row in cur.fetchall()}
                missing = required_columns - actual
                if missing:
                    raise RuntimeError(
                        f"Table {table} is missing required columns: {sorted(missing)}"
                    )

            for config in DATASETS:
                inserted, total = import_one(cur, config)
                totals[config["table"]] = (inserted, total)

            # Update only the four imported layers in the catalog.
            for config in DATASETS:
                table = config["table"]
                cur.execute(
                    sql.SQL("SELECT COUNT(*) FROM {}").format(sql.Identifier(table))
                )
                feature_count = cur.fetchone()[0]

                cur.execute("""
                    INSERT INTO dataset_catalog
                        (layer_id, name, source_provider, dataset_version,
                         crs, feature_count, is_available, imported_at, notes)
                    VALUES
                        (%s, %s, %s, %s, 'EPSG:4326', %s, TRUE, NOW(), %s)
                    ON CONFLICT (layer_id) DO UPDATE SET
                        name = EXCLUDED.name,
                        source_provider = EXCLUDED.source_provider,
                        dataset_version = EXCLUDED.dataset_version,
                        crs = EXCLUDED.crs,
                        feature_count = EXCLUDED.feature_count,
                        is_available = TRUE,
                        imported_at = NOW(),
                        notes = EXCLUDED.notes
                """, (
                    table,
                    config["layer_name"],
                    "OpenStreetMap / Geofabrik",
                    os.getenv("DATASET_VERSION", "2026-12-16-coimbatore-district-v1"),
                    feature_count,
                    "District-wide OSM extract; appended with duplicate OSM IDs skipped.",
                ))

        if args.dry_run:
            conn.rollback()
            print("\nDRY RUN COMPLETE: all database changes were rolled back.")
        else:
            conn.commit()
            print("\nIMPORT COMMITTED SUCCESSFULLY.")

        print("\nSummary:")
        for table, (inserted, total) in totals.items():
            print(f"  {table}: inserted {inserted:,}; total {total:,}")

    except Exception:
        conn.rollback()
        print("\nERROR: import failed. All changes in this transaction were rolled back.")
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
