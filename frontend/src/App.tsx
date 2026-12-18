
import { useCallback, useEffect, useState } from 'react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { AIAdvisor } from './pages/AIAdvisor';
import { Comparison } from './pages/Comparison';
import { Dashboard } from './pages/Dashboard';
import { Results } from './pages/Results';
import { Scenarios } from './pages/Scenarios';
import { UrbanMap } from './pages/UrbanMap';
import {
  DEFAULT_MAP_LAYERS,
  compareProposals,
  createProposal,
  extractApiErrorMessage,
  fetchBackendHealth,
  fetchBackendLayers,
  fetchBackendProposals,
  fetchLayerFeatures,
  fetchProposalResults,
  generateAIRecommendations,
  simulateProposal,
} from './services/api';
import type {
  AIAdvisorResponse,
  AppNotification,
  BackendHealthStatus,
  ComparisonResultResponse,
  DrawnFeatureRecord,
  GeoJsonFeatureCollection,
  GeoJsonGeometry,
  LayerAvailability,
  MapLayerConfig,
  PageId,
  SavedProposal,
  ScenarioDefinition,
  ScenarioPlanPayload,
  SimulationResultResponse,
} from './types';
import {
  calculatePolygonAreaSqm,
  calculatePolylineLengthKm,
  countGeometryVertices,
} from './utils/geojson';

const VALID_PAGES: PageId[] = [
  'dashboard',
  'map',
  'scenarios',
  'results',
  'comparison',
  'advisor',
];

const BACKEND_LAYER_IDS = new Set([
  'buildings',
  'roads',
  'green_spaces',
  'waterbodies',
  'existing_transport',
  'hazard_zones',
]);

function getInitialPageFromHash(): PageId {
  const raw = window.location.hash.replace('#', '') as PageId;
  return VALID_PAGES.includes(raw) ? raw : 'dashboard';
}

function buildProposalPayloadFromDrafts(
  features: DrawnFeatureRecord[],
  customName: string,
): {
  name: string;
  proposal_type: 'development_zone' | 'transit_corridor' | 'mixed_scenario';
  geometry: GeoJsonGeometry;
  station_locations: Array<{ name: string; coordinates: [number, number] }>;
} {
  const polygons = features.filter((f) => f.geometry.type === 'Polygon');
  const routes = features.filter((f) => f.geometry.type === 'LineString');
  const stations = features.filter((f) => f.geometry.type === 'Point');

  const station_locations = stations.map((st, idx) => ({
    name: st.label || `Proposed Station ${idx + 1}`,
    coordinates: (st.geometry as { type: 'Point'; coordinates: [number, number] }).coordinates,
  }));

  let geometry: GeoJsonGeometry;
  let proposal_type: 'development_zone' | 'transit_corridor' | 'mixed_scenario';

  if (polygons.length === 1) {
    geometry = polygons[0].geometry;
    proposal_type =
      routes.length > 0 || stations.length > 0 ? 'mixed_scenario' : 'development_zone';
  } else if (polygons.length > 1) {
    geometry = {
      type: 'MultiPolygon',
      coordinates: polygons.map(
        (p) => (p.geometry as { type: 'Polygon'; coordinates: [number, number][][] }).coordinates,
      ),
    };
    proposal_type =
      routes.length > 0 || stations.length > 0 ? 'mixed_scenario' : 'development_zone';
  } else if (routes.length === 1) {
    geometry = routes[0].geometry;
    proposal_type = 'transit_corridor';
  } else if (routes.length > 1) {
    geometry = {
      type: 'MultiLineString',
      coordinates: routes.map(
        (r) => (r.geometry as { type: 'LineString'; coordinates: [number, number][] }).coordinates,
      ),
    };
    proposal_type = 'transit_corridor';
  } else {
    if (!stations.length) {
      throw new Error('Draw a development zone, route, or station before saving.');
    }
    geometry = stations[0].geometry;
    proposal_type = 'transit_corridor';
  }

  return {
    name: customName.trim() || `Coimbatore Proposal (${new Date().toLocaleTimeString()})`,
    proposal_type,
    geometry,
    station_locations,
  };
}

function scenarioPayloadToDrawnRecords(payload: ScenarioPlanPayload): DrawnFeatureRecord[] {
  const now = new Date().toISOString();
  const records: DrawnFeatureRecord[] = [];

  if (payload.geometry.type === 'Polygon') {
    records.push({
      id: `scenario-geom-${Date.now()}`,
      label: payload.name,
      category: 'development_zone',
      geometry: payload.geometry,
      areaSqm: calculatePolygonAreaSqm(payload.geometry.coordinates),
      vertexCount: countGeometryVertices(payload.geometry),
      createdAt: now,
      persistenceStatus: 'temporary_local',
    });
  } else if (payload.geometry.type === 'LineString') {
    records.push({
      id: `scenario-route-${Date.now()}`,
      label: payload.name,
      category: 'transit_route',
      geometry: payload.geometry,
      lengthKm: calculatePolylineLengthKm(payload.geometry.coordinates),
      vertexCount: countGeometryVertices(payload.geometry),
      createdAt: now,
      persistenceStatus: 'temporary_local',
    });
  }

  payload.station_locations.forEach((st, idx) => {
    records.push({
      id: `scenario-station-${Date.now()}-${idx}`,
      label: st.name,
      category: 'transit_station',
      geometry: { type: 'Point', coordinates: st.coordinates },
      vertexCount: 1,
      createdAt: now,
      persistenceStatus: 'temporary_local',
    });
  });

  return records;
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>(getInitialPageFromHash);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus>({
    connected: false,
    status: 'offline',
    databaseConnected: false,
    postgisVersion: null,
    datasetVersion: null,
    error: null,
  });

  const [basemapVisible, setBasemapVisible] = useState(true);
  const [layers, setLayers] = useState<MapLayerConfig[]>(DEFAULT_MAP_LAYERS);
  const [backendLayerData, setBackendLayerData] = useState<
    Record<string, GeoJsonFeatureCollection>
  >({});
  const [loadingLayerIds, setLoadingLayerIds] = useState<string[]>([]);

  const [draftFeatures, setDraftFeatures] = useState<DrawnFeatureRecord[]>([]);
  const [draftProposalName, setDraftProposalName] = useState('');
  const [savedProposals, setSavedProposals] = useState<SavedProposal[]>([]);
  const [activeScenario, setActiveScenario] = useState<ScenarioDefinition | null>(null);
  const [activeSimulation, setActiveSimulation] = useState<SimulationResultResponse | null>(null);
  const [activeComparison, setActiveComparison] = useState<ComparisonResultResponse | null>(null);
  const [aiAdvice, setAiAdvice] = useState<AIAdvisorResponse | null>(null);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [recentEvents, setRecentEvents] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const appendEvent = useCallback((message: string) => {
    setRecentEvents((prev) => [message, ...prev].slice(0, 20));
  }, []);

  const refreshBackendState = useCallback(async () => {
    const health = await fetchBackendHealth();
    setBackendHealth(health);

    if (!health.connected) {
      setNotifications([
        {
          id: 'backend-offline',
          title: 'FastAPI Backend Not Detected',
          detail:
            'Run FastAPI (uvicorn) and PostgreSQL/PostGIS locally to query geographic datasets, save proposals, and run spatial impact simulations.',
          tone: 'warning',
        },
      ]);
      return;
    }

    if (!health.databaseConnected) {
      setNotifications([
        {
          id: 'db-offline',
          title: 'PostGIS Database Unavailable',
          detail:
            health.error ??
            'FastAPI responded, but PostgreSQL/PostGIS connection failed. Check DATABASE_URL.',
          tone: 'warning',
        },
      ]);
      return;
    }

    setNotifications([
      {
        id: 'backend-connected',
        title: 'PostGIS Spatial Engine Connected',
        detail: `Database active (${health.postgisVersion ?? 'PostGIS'}) · Dataset version ${health.datasetVersion ?? '1.0'}.`,
        tone: 'info',
      },
    ]);

    try {
      const [catalog, proposals] = await Promise.all([
        fetchBackendLayers(),
        fetchBackendProposals(),
      ]);
      setSavedProposals(proposals);

      setLayers((prev) =>
        prev.map((layer) => {
          const match = catalog.find((c) => c.layer_id === layer.id);
          if (!match) return layer;
          const isAvail = Boolean(match.is_available);
          const count = typeof match.feature_count === 'number' ? match.feature_count : undefined;
          const nextAvailability: LayerAvailability = isAvail ? 'postgis_ready' : 'unavailable';
          const nextLabel = isAvail
            ? 'PostGIS dataset'
            : layer.id === 'hazard_zones'
              ? 'Unavailable (no verified hazard source)'
              : layer.id === 'population_grids'
                ? 'GHSL 2025 raster heatmap available'
                : 'Unavailable';
          return {
            ...layer,
            availability: nextAvailability,
            availabilityLabel: nextLabel,
            featureCount: count,
          };
        }),
      );
    } catch (error) {
      appendEvent(`Layer or proposal sync warning: ${extractApiErrorMessage(error)}`);
    }
  }, [appendEvent]);

  useEffect(() => {
    void refreshBackendState();
  }, [refreshBackendState]);

  useEffect(() => {
    const onHashChange = () => {
      setActivePage(getInitialPageFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const loadBackendLayerForViewport = useCallback(
    async (layerId: string, bbox?: [number, number, number, number]) => {
      if (!BACKEND_LAYER_IDS.has(layerId)) return;
      if (!backendHealth.databaseConnected) return;

      setLoadingLayerIds((prev) => (prev.includes(layerId) ? prev : [...prev, layerId]));
      try {
        const collection = await fetchLayerFeatures(layerId, bbox, 700);
        setBackendLayerData((prev) => ({
          ...prev,
          [layerId]: collection,
        }));
      } catch (error) {
        setGlobalError(extractApiErrorMessage(error));
      } finally {
        setLoadingLayerIds((prev) => prev.filter((id) => id !== layerId));
      }
    },
    [backendHealth.databaseConnected],
  );

  const syncVisibleBackendLayers = useCallback(
    async (bbox?: [number, number, number, number]) => {
      if (!backendHealth.databaseConnected) return;
      const visibleIds = layers
        .filter((l) => l.visible && BACKEND_LAYER_IDS.has(l.id) && l.availability === 'postgis_ready')
        .map((l) => l.id);
      await Promise.all(visibleIds.map((id) => loadBackendLayerForViewport(id, bbox)));
    },
    [backendHealth.databaseConnected, layers, loadBackendLayerForViewport],
  );

  const handleNavigate = (page: PageId) => {
    setGlobalError(null);
    setActivePage(page);
    window.location.hash = page;
  };

  const handleToggleLayer = (layerId: string, currentBbox?: [number, number, number, number]) => {
    let turnedOn = false;
    setLayers((prev) =>
      prev.map((layer) => {
        if (layer.id !== layerId) return layer;
        turnedOn = !layer.visible;
        return { ...layer, visible: !layer.visible };
      }),
    );

    if (turnedOn && BACKEND_LAYER_IDS.has(layerId) && backendHealth.databaseConnected) {
      void loadBackendLayerForViewport(layerId, currentBbox);
    } else if (!turnedOn && BACKEND_LAYER_IDS.has(layerId)) {
      setBackendLayerData((prev) => {
        const next = { ...prev };
        delete next[layerId];
        return next;
      });
    }
  };

  const handleSetAllLayers = (visible: boolean, currentBbox?: [number, number, number, number]) => {
    setLayers((prev) => prev.map((layer) => ({ ...layer, visible })));
    if (!visible) {
      setBackendLayerData({});
    } else if (backendHealth.databaseConnected) {
      layers
        .filter((l) => BACKEND_LAYER_IDS.has(l.id) && l.availability === 'postgis_ready')
        .forEach((l) => {
          void loadBackendLayerForViewport(l.id, currentBbox);
        });
    }
  };

  const handleFeaturesChange = (updated: DrawnFeatureRecord[]) => {
    setDraftFeatures(updated);
    if (updated.length > draftFeatures.length) {
      const latest = updated[updated.length - 1];
      appendEvent(`Drawn ${latest.geometry.type} (${latest.label}) on Urban Map.`);
    } else if (updated.length === 0 && draftFeatures.length > 0) {
      appendEvent('Cleared temporary drawings from Urban Map session.');
    }
  };

  const handleSaveDraftProposal = async (proposalName: string): Promise<SavedProposal | null> => {
    if (draftFeatures.length === 0) {
      setGlobalError('Draw at least one zone, corridor, or station on the map before saving.');
      return null;
    }
    setBusyAction('save_proposal');
    setGlobalError(null);
    try {
      const payload = buildProposalPayloadFromDrafts(draftFeatures, proposalName);
      const saved = await createProposal(payload);
      setSavedProposals((prev) => [saved, ...prev]);
      setDraftFeatures((prev) =>
        prev.map((f) => ({ ...f, persistenceStatus: 'saved_postgis' })),
      );
      appendEvent(`Saved proposal "${saved.name}" to PostgreSQL/PostGIS.`);
      return saved;
    } catch (error) {
      const msg = extractApiErrorMessage(error);
      setGlobalError(msg);
      return null;
    } finally {
      setBusyAction(null);
    }
  };

  const handleSimulateDraftProposal = async (proposalName: string) => {
    if (draftFeatures.length === 0) {
      setGlobalError('Draw a development zone, route, or station on the map before running simulation.');
      return;
    }
    setBusyAction('simulate');
    setGlobalError(null);
    try {
      const payload = buildProposalPayloadFromDrafts(draftFeatures, proposalName);
      const result = await simulateProposal(payload);
      setActiveSimulation(result);
      setAiAdvice(null);
      const refreshed = await fetchBackendProposals().catch(() => savedProposals);
      setSavedProposals(refreshed);
      appendEvent(`Completed 4-pillar PostGIS simulation for "${result.proposal_name}".`);
      handleNavigate('results');
    } catch (error) {
      setGlobalError(extractApiErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadScenarioPlanToMap = (
    scenario: ScenarioDefinition,
    planKey: 'planAPayload' | 'planBPayload',
  ) => {
    const payload = scenario[planKey];
    if (!payload) {
      setGlobalError('This plan has no saved geometry. Draw the plan on the Urban Map first.');
      return;
    }
    setActiveScenario(scenario);
    setDraftFeatures(scenarioPayloadToDrawnRecords(payload));
    setDraftProposalName(payload.name);
    appendEvent(`Loaded "${payload.name}" onto Urban Map.`);
    handleNavigate('map');
  };

  const handleSimulateScenarioPlan = async (
    scenario: ScenarioDefinition,
    planKey: 'planAPayload' | 'planBPayload',
  ) => {
    const payload = scenario[planKey];
    if (!payload) {
      setGlobalError('This plan has no saved geometry. Load it onto the Urban Map and draw its geometry first.');
      return;
    }
    setActiveScenario(scenario);
    setBusyAction(`simulate_${scenario.id}_${planKey}`);
    setGlobalError(null);
    try {
      const result = await simulateProposal({
        name: payload.name,
        proposal_type: payload.proposal_type,
        geometry: payload.geometry,
        station_locations: payload.station_locations,
      });
      setActiveSimulation(result);
      setAiAdvice(null);
      const refreshed = await fetchBackendProposals().catch(() => savedProposals);
      setSavedProposals(refreshed);
      appendEvent(`Simulated ${payload.name} in PostGIS.`);
      handleNavigate('results');
    } catch (error) {
      setGlobalError(extractApiErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCompareScenarioPlans = async (scenario: ScenarioDefinition) => {
    const payloadA = scenario.planAPayload;
    const payloadB = scenario.planBPayload;

    if (!payloadA || !payloadB) {
      setGlobalError(
        `Cannot compare "${scenario.title}" yet. Both Plan A and Plan B need saved geometry. Load each plan onto the Urban Map, draw its geometry, and save the proposals before comparing.`,
      );
      return;
    }

    setActiveScenario(scenario);
    setBusyAction(`compare_${scenario.id}`);
    setGlobalError(null);

    try {
      const existingA = savedProposals.find((p) => p.name === payloadA.name);
      const existingB = savedProposals.find((p) => p.name === payloadB.name);

      const planA =
        existingA ??
        (await createProposal({
          name: payloadA.name,
          proposal_type: payloadA.proposal_type,
          geometry: payloadA.geometry,
          station_locations: payloadA.station_locations,
        }));

      const planB =
        existingB ??
        (await createProposal({
          name: payloadB.name,
          proposal_type: payloadB.proposal_type,
          geometry: payloadB.geometry,
          station_locations: payloadB.station_locations,
        }));

      const comparison = await compareProposals(planA.id, planB.id);
      setActiveComparison(comparison);
      setAiAdvice(null);

      const refreshed = await fetchBackendProposals().catch(() => savedProposals);
      setSavedProposals(refreshed);

      appendEvent(`Compared "${planA.name}" vs "${planB.name}".`);
      handleNavigate('comparison');
    } catch (error) {
      setGlobalError(extractApiErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadProposalResults = async (proposalId: string) => {
    setBusyAction('load_results');
    setGlobalError(null);
    try {
      const existing = await fetchProposalResults(proposalId).catch(() => null);
      const result = existing ?? (await simulateProposal({ proposal_id: proposalId }));
      setActiveSimulation(result);
      setAiAdvice(null);
      handleNavigate('results');
    } catch (error) {
      setGlobalError(extractApiErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCompareProposalsByIds = async (planAId: string, planBId: string) => {
    setBusyAction('compare_plans');
    setGlobalError(null);
    try {
      const comparison = await compareProposals(planAId, planBId);
      setActiveComparison(comparison);
      setAiAdvice(null);
      appendEvent(
        `Compared "${comparison.plan_a.proposal_name}" vs "${comparison.plan_b.proposal_name}".`,
      );
    } catch (error) {
      setGlobalError(extractApiErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateAIAdvice = async () => {
    if (!activeSimulation && !activeComparison) {
      setGlobalError(
        'Run a spatial simulation or Plan A vs Plan B comparison first before requesting Gemini recommendations.',
      );
      return;
    }
    setBusyAction('ai_advisor');
    setGlobalError(null);
    try {
      const advice = await generateAIRecommendations({
        proposal_id: activeSimulation?.proposal_id,
        simulation_result: activeSimulation ?? undefined,
        comparison_result: activeComparison ?? undefined,
      });
      setAiAdvice(advice);
      appendEvent('Generated grounded Gemini AI mitigation recommendations.');
    } catch (error) {
      setGlobalError(extractApiErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  };

  const handleDismissNotification = (id: string) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <Sidebar
        activePage={activePage}
        onNavigate={handleNavigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        draftFeatureCount={draftFeatures.length}
        savedProposalCount={savedProposals.length}
        backendHealth={backendHealth}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <Header
          activePage={activePage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          notifications={notifications}
          onDismissNotification={handleDismissNotification}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto space-y-4">
          {globalError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 flex items-start justify-between gap-3"
            >
              <span>{globalError}</span>
              <button
                type="button"
                onClick={() => setGlobalError(null)}
                className="font-semibold text-red-800 hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {activePage === 'dashboard' && (
            <Dashboard
              onNavigate={handleNavigate}
              backendHealth={backendHealth}
              layers={layers}
              draftFeatures={draftFeatures}
              savedProposals={savedProposals}
              activeSimulation={activeSimulation}
              recentEvents={recentEvents}
              onRefreshHealth={() => void refreshBackendState()}
              onOpenProposalResults={(id) => void handleLoadProposalResults(id)}
            />
          )}

          {activePage === 'map' && (
            <UrbanMap
              layers={layers}
              basemapVisible={basemapVisible}
              onToggleBasemap={() => setBasemapVisible((prev) => !prev)}
              onToggleLayer={handleToggleLayer}
              onSetAllLayers={handleSetAllLayers}
              features={draftFeatures}
              onFeaturesChange={handleFeaturesChange}
              draftProposalName={draftProposalName}
              onDraftProposalNameChange={setDraftProposalName}
              backendHealth={backendHealth}
              backendLayerData={backendLayerData}
              loadingLayerIds={loadingLayerIds}
              onSyncVisibleLayers={(bbox) => void syncVisibleBackendLayers(bbox)}
              onSaveProposal={handleSaveDraftProposal}
              onSimulateProposal={handleSimulateDraftProposal}
              busyAction={busyAction}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'scenarios' && (
            <Scenarios
              selectedScenarioId={activeScenario?.id ?? null}
              onSelectScenario={setActiveScenario}
              onLoadPlanToMap={handleLoadScenarioPlanToMap}
              onSimulatePlan={handleSimulateScenarioPlan}
              onCompareScenario={handleCompareScenarioPlans}
              busyAction={busyAction}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'results' && (
            <Results
              activeScenario={activeScenario}
              activeSimulation={activeSimulation}
              savedProposals={savedProposals}
              draftFeatures={draftFeatures}
              onSelectProposalForResults={(id) => void handleLoadProposalResults(id)}
              onGenerateAIAdvice={() => {
                handleNavigate('advisor');
                void handleGenerateAIAdvice();
              }}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'comparison' && (
            <Comparison
              savedProposals={savedProposals}
              activeComparison={activeComparison}
              onCompareProposals={handleCompareProposalsByIds}
              busyAction={busyAction}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'advisor' && (
            <AIAdvisor
              activeSimulation={activeSimulation}
              activeComparison={activeComparison}
              aiAdvice={aiAdvice}
              onGenerateAdvice={() => void handleGenerateAIAdvice()}
              busyAction={busyAction}
              onNavigate={handleNavigate}
            />
          )}
        </main>
      </div>
    </div>
  );
}
