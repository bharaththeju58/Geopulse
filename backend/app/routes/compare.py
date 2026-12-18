from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.schemas import CompareRequest
from app.services.comparison_service import compare_simulations
from app.services.simulation_service import run_simulation_for_proposal

router = APIRouter(prefix="/api", tags=["compare"])


@router.post("/compare")
def compare_plans(payload: CompareRequest, db: Session = Depends(get_db)):
    """Recalculate both saved plans for every comparison.

    Do not reuse a previously stored simulation here: a proposal may have been
    edited/re-saved or the underlying dataset may have changed since that run.
    """
    if payload.plan_a_id == payload.plan_b_id:
        raise HTTPException(
            status_code=422,
            detail="Plan A and Plan B must reference two distinct saved proposals.",
        )

    try:
        plan_a_sim = run_simulation_for_proposal(db, proposal_id=payload.plan_a_id)
        plan_b_sim = run_simulation_for_proposal(db, proposal_id=payload.plan_b_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"Comparison failed: {exc}") from exc

    return compare_simulations(plan_a_sim, plan_b_sim)
