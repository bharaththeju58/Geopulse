from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.schemas import SimulateRequest
from app.services.simulation_service import run_simulation_for_proposal, save_proposal
from app.spatial.geojson_validator import GeoJSONValidationError

router = APIRouter(prefix="/api", tags=["simulate"])


@router.post("/simulate")
def simulate_proposal(payload: SimulateRequest, db: Session = Depends(get_db)):
    try:
        if payload.proposal_id:
            proposal_id = payload.proposal_id
        else:
            if not payload.geometry:
                raise HTTPException(
                    status_code=422,
                    detail="Either proposal_id or a valid geometry must be supplied.",
                )
            proposal = save_proposal(
                db,
                name=payload.name or "Ad-Hoc Urban Proposal",
                proposal_type=payload.proposal_type or "development_zone",
                geometry=payload.geometry,
                station_locations=[st.model_dump() for st in payload.station_locations],
            )
            proposal_id = str(proposal.id)

        return run_simulation_for_proposal(db, proposal_id=proposal_id)
    except GeoJSONValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
