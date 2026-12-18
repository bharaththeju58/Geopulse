from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


class StationInput(BaseModel):
    name: str = Field(default="Proposed Station", max_length=255)
    coordinates: list[float] = Field(..., min_length=2, max_length=2)


class ProposalCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    proposal_type: Literal["development_zone", "transit_corridor", "mixed_scenario"]
    geometry: dict[str, Any]
    station_locations: list[StationInput] = Field(default_factory=list, max_length=100)
    analysis_assumptions: list[str] = Field(default_factory=list)


class ProposalResponse(BaseModel):
    id: str
    name: str
    proposal_type: str
    geometry: dict[str, Any]
    station_locations: list[dict[str, Any]]
    created_at: str
    dataset_version: str
    analysis_assumptions: list[str]


class SimulateRequest(BaseModel):
    proposal_id: str | None = None
    name: str | None = Field(default=None, max_length=255)
    proposal_type: Literal["development_zone", "transit_corridor", "mixed_scenario"] | None = None
    geometry: dict[str, Any] | None = None
    station_locations: list[StationInput] = Field(default_factory=list, max_length=100)


class SocialExposureOutput(BaseModel):
    affected_buildings: int
    estimated_population_exposure: float | None
    population_status: Literal["available", "unavailable"]
    affected_building_area_sqm: float
    note: str


class MobilityOutput(BaseModel):
    population_near_proposed_stations: float | None
    population_near_existing_stations: float | None
    net_accessibility_gain: float | None
    population_status: Literal["available", "unavailable"]
    buffer_distance_m: int = 500
    proposed_station_count: int
    existing_station_count_in_study: int
    note: str


class EnvironmentOutput(BaseModel):
    green_area_overlap_sqm: float
    green_area_affected_percentage: float
    total_study_green_area_sqm: float
    nearest_waterbody_distance_m: float | None
    waterbody_sensitivity_note: str


class HazardOutput(BaseModel):
    status: Literal["available", "unavailable"]
    hazard_type: str | None = None
    affected_area_sqm: float | None = None
    reason: str


class SimulationMetadata(BaseModel):
    data_sources: list[str]
    analysis_date: str
    crs: str
    buffer_distance_m: int
    dataset_version: str
    assumptions: list[str]
    limitations: list[str]


class SimulationResponse(BaseModel):
    proposal_id: str
    proposal_name: str
    social: SocialExposureOutput
    mobility: MobilityOutput
    environment: EnvironmentOutput
    hazards: HazardOutput
    metadata: SimulationMetadata


class CompareRequest(BaseModel):
    plan_a_id: str
    plan_b_id: str


class AIRecommendationRequest(BaseModel):
    proposal_id: str | None = None
    simulation_result: SimulationResponse | None = None
    comparison_result: dict[str, Any] | None = None


class AIRecommendationItem(BaseModel):
    title: str
    reason: str
    related_metric: Literal["social", "mobility", "environment", "hazards", "comparison"]
    supporting_evidence: str
    suggested_action: str


class AIAdvisorResponse(BaseModel):
    summary: str
    recommendations: list[AIRecommendationItem]
    limitations: list[str]
