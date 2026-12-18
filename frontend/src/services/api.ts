
import axios from 'axios';
import type {
  AIAdvisorResponse,
  BackendHealthStatus,
  ComparisonResultResponse,
  GeoJsonFeatureCollection,
  GeoJsonGeometry,
  MapLayerConfig,
  SavedProposal,
  SimulationResultResponse,
} from '../types';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  timeout: 20000,
});

export const DEFAULT_MAP_LAYERS: MapLayerConfig[] = [
  { id: 'buildings', name: 'Buildings', description: 'Building footprints', group: 'reference', availability: 'unavailable', availabilityLabel: 'Loading', visible: false, color: '#64748b', geometryType: 'Polygon' },
  { id: 'roads', name: 'Roads', description: 'Road network', group: 'reference', availability: 'unavailable', availabilityLabel: 'Loading', visible: false, color: '#f59e0b', geometryType: 'LineString' },
  { id: 'green_spaces', name: 'Green Spaces', description: 'Parks and green areas', group: 'reference', availability: 'unavailable', availabilityLabel: 'Loading', visible: false, color: '#16a34a', geometryType: 'Polygon' },
  { id: 'waterbodies', name: 'Water Bodies', description: 'Water features', group: 'reference', availability: 'unavailable', availabilityLabel: 'Loading', visible: false, color: '#0284c7', geometryType: 'Polygon' },
  { id: 'existing_transport', name: 'Existing Transport', description: 'Existing transit stations', group: 'reference', availability: 'unavailable', availabilityLabel: 'Loading', visible: false, color: '#7c3aed', geometryType: 'Point' },
  { id: 'hazard_zones', name: 'Hazard Zones', description: 'Verified hazard datasets', group: 'hazard', availability: 'unavailable', availabilityLabel: 'Unavailable', visible: false, color: '#dc2626', geometryType: 'Polygon' },
  { id: 'population_grids', name: 'Population', description: 'GHSL 2025 population grid', group: 'reference', availability: 'unavailable', availabilityLabel: 'Loading', visible: false, color: '#d97706', geometryType: 'Grid' },
];

export function extractApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    return error.message || 'API request failed.';
  }
  return error instanceof Error ? error.message : 'Unexpected error.';
}

export async function fetchBackendHealth(): Promise<BackendHealthStatus> {
  try {
    const { data } = await apiClient.get('/health');
    return {
      connected: true,
      status: data.status ?? 'ok',
      databaseConnected: Boolean(data.database_connected),
      postgisVersion: data.postgis_version ?? null,
      datasetVersion: data.dataset_version ?? null,
      error: data.error ?? null,
    };
  } catch (error) {
    return {
      connected: false,
      status: 'offline',
      databaseConnected: false,
      postgisVersion: null,
      datasetVersion: null,
      error: extractApiErrorMessage(error),
    };
  }
}

export async function fetchBackendLayers(): Promise<any[]> {
  const { data } = await apiClient.get('/layers');
  return data.layers ?? [];
}

export async function fetchBackendProposals(): Promise<SavedProposal[]> {
  const { data } = await apiClient.get('/proposals');
  return data.proposals ?? [];
}

export async function fetchLayerFeatures(
  layerId: string,
  bbox?: [number, number, number, number],
  limit = 600,
): Promise<GeoJsonFeatureCollection> {
  const { data } = await apiClient.get(`/layers/${encodeURIComponent(layerId)}/features`, {
    params: { bbox: bbox?.join(','), limit },
  });
  return data;
}

export async function createProposal(payload: {
  name: string;
  proposal_type: 'development_zone' | 'transit_corridor' | 'mixed_scenario';
  geometry: GeoJsonGeometry;
  station_locations: Array<{ name: string; coordinates: [number, number] }>;
}): Promise<SavedProposal> {
  const { data } = await apiClient.post('/proposals', payload);
  return data;
}

export async function simulateProposal(
  payload:
    | {
        name: string;
        proposal_type: 'development_zone' | 'transit_corridor' | 'mixed_scenario';
        geometry: GeoJsonGeometry;
        station_locations: Array<{ name: string; coordinates: [number, number] }>;
      }
    | { proposal_id: string },
): Promise<SimulationResultResponse> {
  const { data } = await apiClient.post('/simulate', payload);
  return data;
}

export async function fetchProposalResults(
  proposalId: string,
): Promise<SimulationResultResponse> {
  const { data } = await apiClient.get(
    `/proposals/${encodeURIComponent(proposalId)}/results`,
  );
  return data;
}

export async function compareProposals(
  planAId: string,
  planBId: string,
): Promise<ComparisonResultResponse> {
  const { data } = await apiClient.post('/compare', {
    plan_a_id: planAId,
    plan_b_id: planBId,
  });
  return data;
}

export async function generateAIRecommendations(payload: {
  proposal_id?: string;
  simulation_result?: SimulationResultResponse;
  comparison_result?: ComparisonResultResponse;
}): Promise<AIAdvisorResponse> {
  const { data } = await apiClient.post('/ai/recommendations', payload);
  return data;
}

export async function fetchBackendScenarios(): Promise<Record<string, unknown>[]> {
  const { data } = await apiClient.get('/scenarios');
  return data.scenarios ?? [];
}

export async function createScenario(
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { data } = await apiClient.post('/scenarios', payload);
  return data;
}
export async function updateScenario(
  scenarioId: string,
  updates: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { data } = await apiClient.patch(
    `/scenarios/${encodeURIComponent(scenarioId)}`,
    updates,
  );
  return data;
}
export async function fetchScenarioById(
  scenarioId: string,
): Promise<Record<string, unknown>> {
  const { data } = await apiClient.get(
    `/scenarios/${encodeURIComponent(scenarioId)}`,
  );
  return data;
}
export async function deleteProposal(proposalId: string): Promise<void> {
  await apiClient.delete(`/proposals/${encodeURIComponent(proposalId)}`);
}

export async function deleteScenario(scenarioId: string): Promise<void> {
  await apiClient.delete(`/scenarios/${encodeURIComponent(scenarioId)}`);
}