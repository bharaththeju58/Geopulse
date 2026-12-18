from __future__ import annotations

from typing import Any


def _compute_pct_diff(a: float | int | None, b: float | int | None) -> float | None:
    """Computes percentage change from Plan A to Plan B safely; returns None when unavailable or zero base."""
    if a is None or b is None:
        return None
    if a == 0:
        return 0.0 if b == 0 else None
    return round(((float(b) - float(a)) / abs(float(a))) * 100.0, 2)


def compare_simulations(
    plan_a_sim: dict[str, Any],
    plan_b_sim: dict[str, Any],
) -> dict[str, Any]:
    """Compare Plan A and Plan B actual simulation outputs without declaring an automatic universal winner."""
    a_soc = plan_a_sim["social"]
    b_soc = plan_b_sim["social"]
    a_mob = plan_a_sim["mobility"]
    b_mob = plan_b_sim["mobility"]
    a_env = plan_a_sim["environment"]
    b_env = plan_b_sim["environment"]
    a_haz = plan_a_sim["hazards"]
    b_haz = plan_b_sim["hazards"]

    metrics = [
        {
            "key": "affected_buildings",
            "label": "Buildings Potentially Affected",
            "unit": "buildings",
            "preference": "lower_is_better",
            "plan_a": a_soc["affected_buildings"],
            "plan_b": b_soc["affected_buildings"],
            "pct_diff": _compute_pct_diff(
                a_soc["affected_buildings"], b_soc["affected_buildings"]
            ),
        },
        {
            "key": "estimated_population_exposure",
            "label": "Estimated Population Exposure",
            "unit": "persons",
            "preference": "lower_is_better",
            "plan_a": a_soc["estimated_population_exposure"],
            "plan_b": b_soc["estimated_population_exposure"],
            "pct_diff": _compute_pct_diff(
                a_soc["estimated_population_exposure"],
                b_soc["estimated_population_exposure"],
            ),
        },
        {
            "key": "affected_building_area_sqm",
            "label": "Building Footprint Overlap",
            "unit": "m²",
            "preference": "lower_is_better",
            "plan_a": a_soc["affected_building_area_sqm"],
            "plan_b": b_soc["affected_building_area_sqm"],
            "pct_diff": _compute_pct_diff(
                a_soc["affected_building_area_sqm"],
                b_soc["affected_building_area_sqm"],
            ),
        },
        {
            "key": "population_near_proposed_stations",
            "label": "Population Near Proposed Stations (500m)",
            "unit": "persons",
            "preference": "higher_is_better",
            "plan_a": a_mob["population_near_proposed_stations"],
            "plan_b": b_mob["population_near_proposed_stations"],
            "pct_diff": _compute_pct_diff(
                a_mob["population_near_proposed_stations"],
                b_mob["population_near_proposed_stations"],
            ),
        },
        {
            "key": "net_accessibility_gain",
            "label": "Net Additional Accessibility Gain",
            "unit": "persons",
            "preference": "higher_is_better",
            "plan_a": a_mob["net_accessibility_gain"],
            "plan_b": b_mob["net_accessibility_gain"],
            "pct_diff": _compute_pct_diff(
                a_mob["net_accessibility_gain"], b_mob["net_accessibility_gain"]
            ),
        },
        {
            "key": "green_area_overlap_sqm",
            "label": "Green-Space Overlap Area",
            "unit": "m²",
            "preference": "lower_is_better",
            "plan_a": a_env["green_area_overlap_sqm"],
            "plan_b": b_env["green_area_overlap_sqm"],
            "pct_diff": _compute_pct_diff(
                a_env["green_area_overlap_sqm"], b_env["green_area_overlap_sqm"]
            ),
        },
        {
            "key": "green_area_affected_percentage",
            "label": "Green-Space Affected Percentage",
            "unit": "%",
            "preference": "lower_is_better",
            "plan_a": a_env["green_area_affected_percentage"],
            "plan_b": b_env["green_area_affected_percentage"],
            "pct_diff": _compute_pct_diff(
                a_env["green_area_affected_percentage"],
                b_env["green_area_affected_percentage"],
            ),
        },
        {
            "key": "hazard_affected_area_sqm",
            "label": "Verified Hazard Exposure Area",
            "unit": "m²",
            "preference": "lower_is_better",
            "plan_a": a_haz.get("affected_area_sqm") if a_haz["status"] == "available" else None,
            "plan_b": b_haz.get("affected_area_sqm") if b_haz["status"] == "available" else None,
            "pct_diff": _compute_pct_diff(
                a_haz.get("affected_area_sqm") if a_haz["status"] == "available" else None,
                b_haz.get("affected_area_sqm") if b_haz["status"] == "available" else None,
            ),
            "status_note": (
                None
                if a_haz["status"] == "available" and b_haz["status"] == "available"
                else "Hazard exposure unavailable (no verified hazard dataset)"
            ),
        },
    ]

    plan_a_advantages: list[str] = []
    plan_b_advantages: list[str] = []
    trade_offs: list[str] = []

    if a_soc["affected_buildings"] < b_soc["affected_buildings"]:
        plan_a_advantages.append(
            f"Intersects fewer building footprints ({a_soc['affected_buildings']} vs {b_soc['affected_buildings']})."
        )
    elif b_soc["affected_buildings"] < a_soc["affected_buildings"]:
        plan_b_advantages.append(
            f"Intersects fewer building footprints ({b_soc['affected_buildings']} vs {a_soc['affected_buildings']})."
        )

    if a_env["green_area_overlap_sqm"] < b_env["green_area_overlap_sqm"]:
        plan_a_advantages.append(
            f"Preserves more urban green space ({a_env['green_area_overlap_sqm']} m² vs {b_env['green_area_overlap_sqm']} m² overlap)."
        )
    elif b_env["green_area_overlap_sqm"] < a_env["green_area_overlap_sqm"]:
        plan_b_advantages.append(
            f"Preserves more urban green space ({b_env['green_area_overlap_sqm']} m² vs {a_env['green_area_overlap_sqm']} m² overlap)."
        )

    if (
        a_mob["net_accessibility_gain"] is not None
        and b_mob["net_accessibility_gain"] is not None
    ):
        if a_mob["net_accessibility_gain"] > b_mob["net_accessibility_gain"]:
            plan_a_advantages.append(
                f"Delivers higher net 500m accessibility gain (+{a_mob['net_accessibility_gain']} vs +{b_mob['net_accessibility_gain']} persons)."
            )
        elif b_mob["net_accessibility_gain"] > a_mob["net_accessibility_gain"]:
            plan_b_advantages.append(
                f"Delivers higher net 500m accessibility gain (+{b_mob['net_accessibility_gain']} vs +{a_mob['net_accessibility_gain']} persons)."
            )

    if (
        a_env.get("nearest_waterbody_distance_m") is not None
        and b_env.get("nearest_waterbody_distance_m") is not None
    ):
        if a_env["nearest_waterbody_distance_m"] > b_env["nearest_waterbody_distance_m"]:
            plan_a_advantages.append(
                f"Maintains a wider setback from mapped waterbodies ({a_env['nearest_waterbody_distance_m']} m vs {b_env['nearest_waterbody_distance_m']} m)."
            )
        elif b_env["nearest_waterbody_distance_m"] > a_env["nearest_waterbody_distance_m"]:
            plan_b_advantages.append(
                f"Maintains a wider setback from mapped waterbodies ({b_env['nearest_waterbody_distance_m']} m vs {a_env['nearest_waterbody_distance_m']} m)."
            )

    trade_offs.append(
        "No universal winner is declared automatically; planners must weigh social exposure, green-space conservation, waterbody setback, and transit accessibility priorities."
    )
    if a_haz["status"] == "unavailable" or b_haz["status"] == "unavailable":
        trade_offs.append(
            "Verified flood-susceptibility data is unavailable; flood hazard cannot be compared between Plan A and Plan B."
        )

    return {
        "plan_a": {
            "proposal_id": plan_a_sim["proposal_id"],
            "proposal_name": plan_a_sim["proposal_name"],
            "simulation": plan_a_sim,
        },
        "plan_b": {
            "proposal_id": plan_b_sim["proposal_id"],
            "proposal_name": plan_b_sim["proposal_name"],
            "simulation": plan_b_sim,
        },
        "metrics": metrics,
        "interpretation": {
            "plan_a_advantages": plan_a_advantages or ["No clear metric advantage observed on currently available layers."],
            "plan_b_advantages": plan_b_advantages or ["No clear metric advantage observed on currently available layers."],
            "trade_offs": trade_offs,
        },
    }
