import {
  Activity,
  ArrowRight,
  Bot,
  Building2,
  Database,
  FolderKanban,
  GitCompare,
  Layers,
  Map,
  Navigation,
  RefreshCw,
  ShieldAlert,
  Trees,
} from 'lucide-react';
import { LoadingState } from '../components/LoadingState';
import { MapView } from '../components/MapView';
import { MetricCard } from '../components/MetricCard';
import { SCENARIO_DEFINITIONS } from '../data/scenarios';
import type {
  BackendHealthStatus,
  DrawnFeatureRecord,
  MapLayerConfig,
  PageId,
  SavedProposal,
  SimulationResultResponse,
} from '../types';

interface DashboardProps {
  onNavigate: (page: PageId) => void;
  backendHealth: BackendHealthStatus;
  layers: MapLayerConfig[];
  draftFeatures: DrawnFeatureRecord[];
  savedProposals: SavedProposal[];
  activeSimulation: SimulationResultResponse | null;
  recentEvents: string[];
  onRefreshHealth: () => void;
  onOpenProposalResults: (proposalId: string) => void;
}

export function Dashboard({
  onNavigate,
  backendHealth,
  layers,
  draftFeatures,
  savedProposals,
  activeSimulation,
  recentEvents,
  onRefreshHealth,
  onOpenProposalResults,
}: DashboardProps) {
  const readyDatasetCount = layers.filter(
    (l) => l.group !== 'proposal' && l.availability === 'postgis_ready',
  ).length;

  const totalImportedFeatures = layers.reduce(
    (sum, l) => sum + (typeof l.featureCount === 'number' ? l.featureCount : 0),
    0,
  );

  const simulatedProposalCount = savedProposals.filter((p) => p.has_simulation).length;

  const impactPillars = [
    {
      title: 'Social Exposure',
      value: activeSimulation
        ? String(activeSimulation.social.affected_buildings)
        : backendHealth.databaseConnected
          ? 'Ready'
          : 'Offline',
      unit: activeSimulation ? 'buildings' : undefined,
      description:
        'Intersecting building footprints, affected footprint area (m²), and proportional WorldPop population exposure.',
      status: activeSimulation
        ? activeSimulation.social.population_status === 'available'
          ? `${Math.round(activeSimulation.social.estimated_population_exposure ?? 0).toLocaleString()} est. persons`
          : 'Population raster unavailable'
        : backendHealth.databaseConnected
          ? 'Select or draw a proposal'
          : 'Start FastAPI + PostGIS',
      icon: Building2,
      tone: 'orange' as const,
    },
    {
      title: 'Mobility & Accessibility',
      value: activeSimulation
        ? String(activeSimulation.mobility.proposed_station_count)
        : backendHealth.databaseConnected
          ? 'Ready'
          : 'Offline',
      unit: activeSimulation ? 'stations' : undefined,
      description:
        'Deduplicated 500m proximity coverage around proposed vs existing transit stations.',
      status: activeSimulation
        ? activeSimulation.mobility.net_accessibility_gain !== null
          ? `Net gain: ${Math.round(activeSimulation.mobility.net_accessibility_gain).toLocaleString()} persons`
          : '500m buffer computed'
        : backendHealth.databaseConnected
          ? '500m buffer analysis ready'
          : 'Start FastAPI + PostGIS',
      icon: Navigation,
      tone: 'blue' as const,
    },
    {
      title: 'Environmental Impact',
      value: activeSimulation
        ? `${activeSimulation.environment.green_area_affected_percentage.toFixed(2)}%`
        : backendHealth.databaseConnected
          ? 'Ready'
          : 'Offline',
      description:
        'Green-space intersection area, affected percentage, and separate waterbody proximity sensitivity.',
      status: activeSimulation
        ? `${Math.round(activeSimulation.environment.green_area_overlap_sqm).toLocaleString()} m² green overlap`
        : backendHealth.databaseConnected
          ? 'Green & water layers ready'
          : 'Start FastAPI + PostGIS',
      icon: Trees,
      tone: 'green' as const,
    },
    {
      title: 'Natural Hazard Vulnerability',
      value: activeSimulation
        ? activeSimulation.hazards.status === 'available'
          ? `${Math.round(activeSimulation.hazards.affected_area_sqm ?? 0).toLocaleString()}`
          : 'Unavailable'
        : 'Verified Check',
      unit:
        activeSimulation && activeSimulation.hazards.status === 'available' ? 'm²' : undefined,
      description:
        'Overlap with verified flood-susceptibility zones; reports unavailable when verified hazard data is absent.',
      status: activeSimulation
        ? activeSimulation.hazards.reason
        : 'Never substitutes 0 for missing hazard layer',
      icon: ShieldAlert,
      tone: 'red' as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Four Summary Cards */}
      <section aria-label="Platform summary metrics">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <MetricCard
            title="Geographic Datasets"
            value={
              backendHealth.databaseConnected
                ? String(readyDatasetCount)
                : 'Offline'
            }
            unit={backendHealth.databaseConnected ? 'layers active' : undefined}
            statusLabel={
              backendHealth.databaseConnected
                ? `${totalImportedFeatures.toLocaleString()} PostGIS features`
                : 'FastAPI / PostGIS offline'
            }
            description={
              backendHealth.databaseConnected
                ? 'Coimbatore OpenStreetMap extracts served dynamically via PostGIS.'
                : 'OpenStreetMap Coimbatore extracts are staged locally; connect FastAPI + PostGIS to query.'
            }
            icon={Database}
            tone="slate"
            actionLabel="Inspect Map Layers"
            onAction={() => onNavigate('map')}
          />
          <MetricCard
            title="Development Proposals"
            value={
              backendHealth.databaseConnected
                ? String(savedProposals.length)
                : String(draftFeatures.length)
            }
            unit={
              backendHealth.databaseConnected
                ? savedProposals.length === 1
                  ? 'saved'
                  : 'saved'
                : draftFeatures.length === 1
                  ? 'local draft'
                  : 'local drafts'
            }
            statusLabel={
              backendHealth.databaseConnected
                ? `${draftFeatures.length} unsaved local drafts`
                : 'Local session drafts only'
            }
            description="Draw zones, routes, or station markers on the Coimbatore map and persist to PostGIS."
            icon={Layers}
            tone="blue"
            actionLabel="Draw on Urban Map"
            onAction={() => onNavigate('map')}
          />
          <MetricCard
            title="Completed Simulations"
            value={
              backendHealth.databaseConnected
                ? String(simulatedProposalCount || (activeSimulation ? 1 : 0))
                : '0'
            }
            unit="runs"
            statusLabel={
              activeSimulation
                ? `Active: ${activeSimulation.proposal_name}`
                : backendHealth.databaseConnected
                  ? 'Ready to execute simulation'
                  : 'Requires FastAPI backend'
            }
            description="Spatial calculations across Social, Mobility, Environment, and Hazards in EPSG:32643."
            icon={Activity}
            tone="orange"
            actionLabel="View Simulation Results"
            onAction={() => onNavigate('results')}
          />
          <MetricCard
            title="Available Scenarios"
            value={String(SCENARIO_DEFINITIONS.length)}
            unit="preloaded"
            statusLabel="Plan A vs Plan B ready"
            description="Coimbatore demonstration scenarios prepared for transit, residential, and waterbody sensitivity."
            icon={FolderKanban}
            tone="green"
            actionLabel="Open Scenario Library"
            onAction={() => onNavigate('scenarios')}
          />
        </div>
      </section>

      {/* Geographic Overview + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <section
          aria-label="Coimbatore geographic overview"
          className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between gap-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900">
                Geographic Overview · Coimbatore Study Area
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Interactive reference view centered at 11.0168° N, 76.9558° E (EPSG:4326 · UTM Zone 43N metric calculations).
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={onRefreshHealth}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Check API</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <Map className="w-4 h-4" />
                <span>Open Urban Map</span>
              </button>
            </div>
          </div>

          <MapView
            heightClassName="h-64 sm:h-72"
            compact
            showLegend={false}
            basemapVisible
            features={draftFeatures}
            interactiveDrawing={draftFeatures.length > 0}
          />

          <p className="text-xs text-slate-500">
            {backendHealth.databaseConnected
              ? `Connected to FastAPI & PostGIS (${backendHealth.postgisVersion ?? 'active'}). Toggle analytical layers in Urban Map to inspect Coimbatore buildings, roads, green spaces, waterbodies, and transit stops.`
              : 'Basemap tiles render live OpenStreetMap context. Start FastAPI and PostgreSQL/PostGIS locally to query Coimbatore analytical layers and execute impact simulations.'}
          </p>
        </section>

        {/* Quick Actions & Recent Activity / Saved Proposals */}
        <div className="flex flex-col gap-6">
          <section
            aria-label="Quick navigation actions"
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3"
          >
            <h2 className="text-base font-semibold text-slate-900">Quick Actions</h2>
            <p className="text-xs text-slate-600">
              Jump directly to core planning workflows.
            </p>
            <div className="grid grid-cols-1 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 text-left transition-colors"
              >
                <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800">
                  <Map className="w-4 h-4 text-blue-600" />
                  <span>Open Urban Map</span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('scenarios')}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 text-left transition-colors"
              >
                <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800">
                  <FolderKanban className="w-4 h-4 text-emerald-600" />
                  <span>Explore Scenarios</span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('comparison')}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 text-left transition-colors"
              >
                <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800">
                  <GitCompare className="w-4 h-4 text-amber-600" />
                  <span>Compare Plans</span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('advisor')}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 text-left transition-colors"
              >
                <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800">
                  <Bot className="w-4 h-4 text-blue-600" />
                  <span>View AI Advisor</span>
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </section>

          <section
            aria-label="Recent planning activity"
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex-1 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {savedProposals.length > 0 ? 'Saved Proposals & Activity' : 'Recent Activity'}
              </h2>
              <span className="text-xs text-slate-500 font-mono-tabular">
                {savedProposals.length > 0
                  ? `${savedProposals.length} saved`
                  : `${recentEvents.length} events`}
              </span>
            </div>

            {savedProposals.length > 0 ? (
              <ul className="space-y-2 text-xs text-slate-700">
                {savedProposals.slice(0, 4).map((prop) => (
                  <li
                    key={prop.id}
                    className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-medium text-slate-800">{prop.name}</span>
                    <button
                      type="button"
                      onClick={() => onOpenProposalResults(prop.id)}
                      className="text-blue-600 hover:underline font-semibold shrink-0"
                    >
                      Inspect
                    </button>
                  </li>
                ))}
              </ul>
            ) : recentEvents.length === 0 ? (
              <LoadingState
                variant="empty"
                title="No Planning Activity Yet"
                description="Draw a proposal on the Urban Map or simulate a Scenario to record PostGIS analysis runs."
                actionLabel="Start on Urban Map"
                onAction={() => onNavigate('map')}
              />
            ) : (
              <ul className="space-y-2 text-xs text-slate-700">
                {recentEvents.slice(0, 5).map((item, idx) => (
                  <li
                    key={`${idx}-${item}`}
                    className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-100"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Four Impact Pillars */}
      <section aria-label="Spatial impact pillars" className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Four Spatial Impact Pillars
          </h2>
          <p className="text-xs text-slate-600">
            {activeSimulation
              ? `Showing latest computed metrics for "${activeSimulation.proposal_name}".`
              : 'Authoritative metric dimensions calculated in PostGIS (EPSG:32643) when proposals are simulated.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {impactPillars.map((pillar) => (
            <MetricCard
              key={pillar.title}
              title={pillar.title}
              value={pillar.value}
              unit={pillar.unit}
              statusLabel={pillar.status}
              description={pillar.description}
              icon={pillar.icon}
              tone={pillar.tone}
              actionLabel="View Details"
              onAction={() => onNavigate('results')}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
