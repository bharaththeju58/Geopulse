
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException

from app.services.scenario_service import (
    create_scenario,
    delete_scenario,
    get_scenario_by_id,
    list_scenarios,
    update_scenario,
)

router = APIRouter(prefix="/api", tags=["scenarios"])


@router.get("/scenarios")
def get_scenarios():
    return {"scenarios": list_scenarios()}


@router.get("/scenarios/{scenario_id}")
def get_scenario(scenario_id: str):
    scenario = get_scenario_by_id(scenario_id)

    if not scenario:
        raise HTTPException(status_code=404, detail="Scenario not found.")

    return scenario


@router.post("/scenarios", status_code=201)
def post_scenario(data: dict[str, Any]):
    try:
        return create_scenario(data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except OSError as exc:
        raise HTTPException(
            status_code=500,
            detail="Could not save scenario.",
        ) from exc


@router.patch("/scenarios/{scenario_id}")
def patch_scenario(scenario_id: str, updates: dict[str, Any]):
    try:
        scenario = update_scenario(scenario_id, updates)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except OSError as exc:
        raise HTTPException(
            status_code=500,
            detail="Could not update scenario.",
        ) from exc

    if not scenario:
        raise HTTPException(status_code=404, detail="Scenario not found.")

    return scenario


@router.delete("/scenarios/{scenario_id}")
def remove_scenario(scenario_id: str):
    try:
        deleted = delete_scenario(scenario_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Saved custom scenario not found.",
        )

    return {
        "message": "Scenario deleted successfully.",
        "id": scenario_id,
    }
