from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.schemas import ProposalCreateRequest
from app.services.simulation_service import get_latest_simulation_result, save_proposal
from app.spatial.geojson_validator import GeoJSONValidationError
from uuid import UUID

router = APIRouter(prefix="/api", tags=["proposals"])


@router.get("/proposals")
def list_proposals(db: Session = Depends(get_db)):
    rows = (
        db.execute(
            text(
                """
                SELECT
                    p.id::text AS id,
                    p.name,
                    p.proposal_type,
                    ST_AsGeoJSON(p.geom)::json AS geometry,
                    p.station_locations,
                    p.created_at,
                    p.dataset_version,
                    p.analysis_assumptions,
                    EXISTS (
                        SELECT 1 FROM simulation_results sr WHERE sr.proposal_id = p.id
                    ) AS has_simulation
                FROM proposals p
                ORDER BY p.created_at DESC
                LIMIT 100
                """
            )
        )
        .mappings()
        .all()
    )
    proposals = []
    for r in rows:
        item = dict(r)
        item["created_at"] = item["created_at"].isoformat() if item["created_at"] else ""
        proposals.append(item)
    return {"proposals": proposals}


@router.post("/proposals", status_code=201)
def create_proposal(payload: ProposalCreateRequest, db: Session = Depends(get_db)):
    try:
        proposal = save_proposal(
            db,
            name=payload.name,
            proposal_type=payload.proposal_type,
            geometry=payload.geometry,
            station_locations=[st.model_dump() for st in payload.station_locations],
            analysis_assumptions=payload.analysis_assumptions or None,
        )
    except GeoJSONValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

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
                    created_at,
                    dataset_version,
                    analysis_assumptions
                FROM proposals
                WHERE id = CAST(:id AS uuid)
                """
            ),
            {"id": str(proposal.id)},
        )
        .mappings()
        .one()
    )
    result = dict(row)
    result["created_at"] = result["created_at"].isoformat() if result["created_at"] else ""
    return result


@router.get("/proposals/{proposal_id}/results")
def get_proposal_results(proposal_id: str, db: Session = Depends(get_db)):
    try:
        result = get_latest_simulation_result(db, proposal_id)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"Invalid proposal ID: {exc}") from exc

    if not result:
        raise HTTPException(
            status_code=404,
            detail=f"No simulation results found for proposal '{proposal_id}'.",
        )
    return result
@router.delete("/proposals/{proposal_id}")
def delete_proposal(proposal_id: str, db: Session = Depends(get_db)):
    try:
        parsed_id = UUID(proposal_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid proposal ID.")

    result = db.execute(
        text("DELETE FROM proposals WHERE id = :proposal_id"),
        {"proposal_id": parsed_id},
    )

    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Proposal not found.")

    db.commit()

    return {"message": "Proposal and linked simulation results deleted.", "id": proposal_id}