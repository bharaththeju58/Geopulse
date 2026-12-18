
from __future__ import annotations

import json
import uuid
from typing import Any

from app.config import SCENARIOS_DIR


def list_scenarios() -> list[dict[str, Any]]:
    scenarios: list[dict[str, Any]] = []

    if not SCENARIOS_DIR.exists():
        return scenarios

    for path in sorted(SCENARIOS_DIR.glob("scenario_*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            scenarios.append(data)
        except (json.JSONDecodeError, OSError):
            continue

    return scenarios


def get_scenario_by_id(scenario_id: str) -> dict[str, Any] | None:
    for scenario in list_scenarios():
        if scenario.get("id") == scenario_id:
            return scenario
    return None


def create_scenario(data: dict[str, Any]) -> dict[str, Any]:
    title = str(data.get("title") or data.get("name") or "").strip()

    if not title:
        raise ValueError("Scenario title is required.")

    scenario = dict(data)
    scenario["id"] = f"custom-{uuid.uuid4().hex[:12]}"
    scenario["title"] = title
    scenario["plan_a_proposal_id"] = None
    scenario["plan_b_proposal_id"] = None

    SCENARIOS_DIR.mkdir(parents=True, exist_ok=True)

    filename = f"scenario_custom_{uuid.uuid4().hex}.json"
    filepath = SCENARIOS_DIR / filename

    filepath.write_text(
        json.dumps(scenario, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    return scenario


def update_scenario(
    scenario_id: str,
    updates: dict[str, Any],
) -> dict[str, Any] | None:
    if not scenario_id.startswith("custom-"):
        raise ValueError("Only saved custom scenarios can be updated.")

    allowed_fields = {
        "plan_a_proposal_id",
        "plan_b_proposal_id",
    }

    if not updates or not set(updates).issubset(allowed_fields):
        raise ValueError("Only Plan A and Plan B proposal links can be updated.")

    for field, value in updates.items():
        if value is not None and (
            not isinstance(value, str) or not value.strip()
        ):
            raise ValueError(f"Invalid value for {field}.")

    if not SCENARIOS_DIR.exists():
        return None

    for path in SCENARIOS_DIR.glob("scenario_custom_*.json"):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))

            if data.get("id") != scenario_id:
                continue

            data.update(updates)

            temporary_path = path.with_suffix(".tmp")
            temporary_path.write_text(
                json.dumps(data, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            temporary_path.replace(path)

            return data

        except (json.JSONDecodeError, OSError):
            continue

    return None


def delete_scenario(scenario_id: str) -> bool:
    if not scenario_id.startswith("custom-"):
        raise ValueError(
            "Only saved custom scenarios can be permanently deleted."
        )

    if not SCENARIOS_DIR.exists():
        return False

    for path in SCENARIOS_DIR.glob("scenario_custom_*.json"):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))

            if data.get("id") == scenario_id:
                path.unlink()
                return True

        except (json.JSONDecodeError, OSError):
            continue

    return False
