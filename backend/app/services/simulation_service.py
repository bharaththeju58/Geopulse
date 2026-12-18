from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import DATASET_VERSION, METRIC_SRID, MOBILITY_BUFFER_METRES
from app.models.spatial_models import Proposal, ProposedStation, SimulationResult
from app.spatial.environment import calculate_environmental_impact
from app.spatial.geojson_validator import (
    validate_geojson_geometry,
    validate_station_coordinates,
)
from app.spatial.hazards import calculate_hazard_vulnerability
from app.spatial.mobility import calculate_mobility_accessibility
from app.spatial.social_exposure import calculate_social_exposure


def save_proposal(
    db: Session,
    *,
    name: str,
    proposal_type: str,
    geometry: dict[str, Any],
    station_locations: list[dict[str, Any]],
    analysis_assumptions: list[str] | None = None,
) -> Proposal:
    valid_geom = validate_geojson_geometry(geometry, enforce_coimbatore_extent=True)
    valid_stations = validate_station_coordinates(
        station_locations, enforce_coimbatore_extent=True
    )

    proposal_id = uuid.uuid4()
    geom_json = json.dumps(valid_geom)

    assumptions = analysis_assumptions or [
        f"Metric calculations projected to EPSG:{METRIC_SRID} (WGS 84 / UTM Zone 43N).",
        f"Mobility accessibility uses {int(MOBILITY_BUFFER_METRES)}m Euclidean station buffers.",
    ]

    db.execute(
        text(
            """
            INSERT INTO proposals (
                id, name, proposal_type, geom, station_locations, dataset_version, analysis_assumptions
            ) VALUES (
                :id, :name, :proposal_type,
                ST_SetSRID(ST_GeomFromGeoJSON(:geom_json), 4326),
                CAST(:station_locations AS jsonb),
                :dataset_version,
                CAST(:assumptions AS jsonb)
            )
            """
        ),
        {
            "id": str(proposal_id),
            "name": name,
            "proposal_type": proposal_type,
            "geom_json": geom_json,
            "station_locations": json.dumps(valid_stations),
            "dataset_version": DATASET_VERSION,
            "assumptions": json.dumps(assumptions),
        },
    )

    for st in valid_stations:
        st_geom_json = json.dumps({"type": "Point", "coordinates": st["coordinates"]})
        db.execute(
            text(
                """
                INSERT INTO stations (proposal_id, name, geom)
                VALUES (:proposal_id, :name, ST_SetSRID(ST_GeomFromGeoJSON(:geom_json), 4326))
                """
            ),
            {
                "proposal_id": str(proposal_id),
                "name": st["name"],
                "geom_json": st_geom_json,
            },
        )

    db.commit()
    return db.get(Proposal, proposal_id)  # type: ignore[return-value]


def run_simulation_for_proposal(
    db: Session,
    *,
    proposal_id: str,
) -> dict[str, Any]:
    row = (
        db.execute(
            text(
                """
                SELECT
                    id::text AS id,
                    name,
                    proposal_type,
                    ST_AsGeoJSON(geom)::json AS geometry,
                    station_locations,
                    dataset_version,
                    analysis_assumptions
                FROM proposals
                WHERE id = CAST(:proposal_id AS uuid)
                """
            ),
            {"proposal_id": proposal_id},
        )
        .mappings()
        .first()
    )

    if not row:
        raise KeyError(f"Proposal '{proposal_id}' not found.")

    proposal_geom = row["geometry"]
    stations = row["station_locations"] or []

    social = calculate_social_exposure(db, proposal_geom)
    mobility = calculate_mobility_accessibility(db, stations)
    environment = calculate_environmental_impact(db, proposal_geom)
    hazards = calculate_hazard_vulnerability(db, proposal_geom)

    catalog_rows = (
        db.execute(
            text(
                "SELECT layer_id, source_provider, is_available, feature_count FROM dataset_catalog"
            )
        )
        .mappings()
        .all()
    )
    data_sources = [
        f"{r['layer_id']} ({r['source_provider']}, rows={r['feature_count']})"
        for r in catalog_rows
        if r["is_available"]
    ]

    limitations = [
        "Results are preliminary spatial planning estimates and do not represent regulatory approval.",
        "500m mobility buffer measures Euclidean proximity, not street-network walking time.",
        "Social exposure indicates potential footprint/population overlap, not confirmed displacement.",
    ]
    if social["population_status"] == "unavailable":
        limitations.append("GHSL 2025 population data is unavailable in population_grids.")
    if hazards["status"] == "unavailable":
        limitations.append("No verified flood-susceptibility or hazard dataset is available.")

    metadata = {
        "data_sources": data_sources,
        "analysis_date": datetime.now(timezone.utc).isoformat(),
        "crs": f"EPSG:4326 (interchange) / EPSG:{METRIC_SRID} (metric calculations)",
        "buffer_distance_m": int(MOBILITY_BUFFER_METRES),
        "dataset_version": row["dataset_version"] or DATASET_VERSION,
        "assumptions": list(row["analysis_assumptions"] or []),
        "limitations": limitations,
    }

    metrics_payload = {
        "social": social,
        "mobility": mobility,
        "environment": environment,
        "hazards": hazards,
    }

    sim_id = uuid.uuid4()
    db.execute(
        text(
            """
            INSERT INTO simulation_results (id, proposal_id, metrics, dataset_version, analysis_metadata)
            VALUES (
                :id,
                CAST(:proposal_id AS uuid),
                CAST(:metrics AS jsonb),
                :dataset_version,
                CAST(:metadata AS jsonb)
            )
            """
        ),
        {
            "id": str(sim_id),
            "proposal_id": proposal_id,
            "metrics": json.dumps(metrics_payload),
            "dataset_version": metadata["dataset_version"],
            "metadata": json.dumps(metadata),
        },
    )
    db.commit()

    return {
        "proposal_id": proposal_id,
        "proposal_name": row["name"],
        **metrics_payload,
        "metadata": metadata,
    }


def get_latest_simulation_result(db: Session, proposal_id: str) -> dict[str, Any] | None:
    row = (
        db.execute(
            text(
                """
                SELECT
                    p.id::text AS proposal_id,
                    p.name AS proposal_name,
                    sr.metrics,
                    sr.analysis_metadata
                FROM proposals p
                JOIN simulation_results sr ON sr.proposal_id = p.id
                WHERE p.id = CAST(:proposal_id AS uuid)
                ORDER BY sr.created_at DESC
                LIMIT 1
                """
            ),
            {"proposal_id": proposal_id},
        )
        .mappings()
        .first()
    )
    if not row:
        return None
    return {
        "proposal_id": row["proposal_id"],
        "proposal_name": row["proposal_name"],
        **row["metrics"],
        "metadata": row["analysis_metadata"],
    }

