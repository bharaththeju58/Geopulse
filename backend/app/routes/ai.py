from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.schemas import AIRecommendationRequest
from app.services.ai_service import AIServiceError, generate_mitigation_recommendations
from app.services.simulation_service import get_latest_simulation_result

router = APIRouter(prefix="/api", tags=["ai"])


@router.post("/ai/recommendations")
def ai_recommendations(
    payload: AIRecommendationRequest, db: Session = Depends(get_db)
):
    sim_data = payload.simulation_result.model_dump() if payload.simulation_result else None

    if not sim_data and payload.proposal_id:
        sim_data = get_latest_simulation_result(db, payload.proposal_id)
        if not sim_data:
            raise HTTPException(
                status_code=404,
                detail=f"No simulation results found for proposal '{payload.proposal_id}'. Run simulation first.",
            )

    try:
        return generate_mitigation_recommendations(
            simulation_result=sim_data,
            comparison_result=payload.comparison_result,
        )
    except AIServiceError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
