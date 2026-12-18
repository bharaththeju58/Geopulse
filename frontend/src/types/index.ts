export type PageId =
  | 'dashboard'
  | 'map'
  | 'scenarios'
  | 'results'
  | 'comparison'
  | 'advisor';

export type DrawingToolMode = 'none' | 'polygon' | 'polyline' | 'marker' | 'edit' | 'delete';

export type LayerGroup = 'basemap' | 'reference' | 'hazard' | 'proposal';

export type LayerAvailability = 'live_basemap' | 'pending_dataset' | 'local_draft' | 'postgis_ready' | 'unavailable';

export interface MapLayerConfig {
  id: string;
  name: string;
  description: string;
  group: LayerGroup;
  availability: LayerAvailability;
  availabilityLabel: string;
  visible: boolean;
  color: string;
  geometryType: 'Tiles' | 'Polygon' | 'LineString' | 'Point' | 'Grid';
  featureCount?: number;
}

export interface GeoJsonPoint {
  type: 'Point';
  coordinates: [number, number]; // [lng, lat]
}

export interface GeoJsonLineString {
  type: 'LineString';
  coordinates: [number, number][];
}

export interface GeoJsonPolygon {
  type: 'Polygon';
  coordinates: [number, number][][];
}

export interface GeoJsonMultiPolygon {
  type: 'MultiPolygon';
  coordinates: [number, number][][][];
}

export interface GeoJsonMultiLineString {
  type: 'MultiLineString';
  coordinates: [number, number][][];
}

export type GeoJsonGeometry =
  | GeoJsonPoint
  | GeoJsonLineString
  | GeoJsonPolygon
  | GeoJsonMultiPolygon
  | GeoJsonMultiLineString;

export interface GeoJsonFeature {
  type: 'Feature';
  properties: Record<string, unknown>;
  geometry: GeoJsonGeometry;
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  layer_id?: string;
  count?: number;
  features: GeoJsonFeature[];
}

export interface DrawnFeatureRecord {
  id: string;
  label: string;
  category: 'development_zone' | 'transit_route' | 'transit_station';
  geometry: GeoJsonPoint | GeoJsonLineString | GeoJsonPolygon;
  areaSqm?: number;
  lengthKm?: number;
  vertexCount: number;
  createdAt: string;
  persistenceStatus: 'temporary_local' | 'saved_postgis';
}

export interface ScenarioPlanOverview {
  label: 'Plan A' | 'Plan B';
  title: string;
  summary: string;
  focusGeometryType: string;
  stationNotes: string;
}

export interface ScenarioPlanPayload {
  name: string;
  proposal_type: 'development_zone' | 'transit_corridor' | 'mixed_scenario';
  summary: string;
  geometry: GeoJsonGeometry;
  station_locations: Array<{ name: string; coordinates: [number, number] }>;
}

export interface ScenarioDefinition {
  id: string;
  number: string;
  title: string;
  description: string;
  category: string;
  objective: string;
  studyFocus: string;
  requiredDatasets: string[];
  planA: ScenarioPlanOverview;
  planB: ScenarioPlanOverview;
  planAProposalId?: string | null;
  planBProposalId?: string | null;
  simulationStatus: 'pending_backend' | 'ready';
  planAPayload?: ScenarioPlanPayload;
  planBPayload?: ScenarioPlanPayload;
}

export interface BackendHealthStatus {
  connected: boolean;
  status: 'ok' | 'degraded' | 'offline';
  databaseConnected: boolean;
  postgisVersion: string | null;
  datasetVersion: string | null;
  error: string | null;
}

export interface SavedProposal {
  id: string;
  name: string;
  proposal_type: 'development_zone' | 'transit_corridor' | 'mixed_scenario';
  geometry: GeoJsonGeometry;
  station_locations: Array<{ name: string; coordinates: [number, number] }>;
  created_at: string;
  dataset_version: string;
  analysis_assumptions: string[];
  has_simulation?: boolean;
}

export interface SimulationResultResponse {
  proposal_id: string;
  proposal_name: string;
  social: {
    affected_buildings: number;
    estimated_population_exposure: number | null;
    population_status: 'available' | 'unavailable';
    affected_building_area_sqm: number;
    note: string;
  };
  mobility: {
    population_near_proposed_stations: number | null;
    population_near_existing_stations: number | null;
    net_accessibility_gain: number | null;
    population_status: 'available' | 'unavailable';
    buffer_distance_m: number;
    proposed_station_count: number;
    existing_station_count_in_study: number;
    note: string;
  };
  environment: {
    green_area_overlap_sqm: number;
    green_area_affected_percentage: number;
    total_study_green_area_sqm: number;
    nearest_waterbody_distance_m: number | null;
    waterbody_sensitivity_note: string;
  };
  hazards: {
    status: 'available' | 'unavailable';
    hazard_type: string | null;
    affected_area_sqm: number | null;
    reason: string;
  };
  metadata: {
    data_sources: string[];
    analysis_date: string;
    crs: string;
    buffer_distance_m: number;
    dataset_version: string;
    assumptions: string[];
    limitations: string[];
  };
}

export interface ComparisonMetricRow {
  key: string;
  label: string;
  unit: string;
  preference: 'lower_is_better' | 'higher_is_better';
  plan_a: number | null;
  plan_b: number | null;
  pct_diff: number | null;
  status_note?: string | null;
}

export interface ComparisonResultResponse {
  plan_a: {
    proposal_id: string;
    proposal_name: string;
    simulation: SimulationResultResponse;
  };
  plan_b: {
    proposal_id: string;
    proposal_name: string;
    simulation: SimulationResultResponse;
  };
  metrics: ComparisonMetricRow[];
  interpretation: {
    plan_a_advantages: string[];
    plan_b_advantages: string[];
    trade_offs: string[];
  };
}

export interface AIRecommendationItem {
  title: string;
  reason: string;
  related_metric: 'social' | 'mobility' | 'environment' | 'hazards' | 'comparison';
  supporting_evidence: string;
  suggested_action: string;
}

export interface AIAdvisorResponse {
  summary: string;
  recommendations: AIRecommendationItem[];
  limitations: string[];
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  tone: 'info' | 'warning';
}
