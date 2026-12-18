import {
  Activity,
  Bot,
  Building2,
  Database,
  Navigation,
  ShieldAlert,
  Trees,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LoadingState } from '../components/LoadingState';
import { MapView } from '../components/MapView';
import type {
  DrawnFeatureRecord,
  PageId,
  SavedProposal,
  ScenarioDefinition,
  SimulationResultResponse,
} from '../types';

interface ResultsProps {
  activeScenario: ScenarioDefinition | null;
  activeSimulation: SimulationResultResponse | null;
  savedProposals: SavedProposal[];
  draftFeatures: DrawnFeatureRecord[];
  onSelectProposalForResults: (proposalId: string) => void;
  onGenerateAIAdvice: () => void;
  onNavigate: (page: PageId) => void;
}

const EMPTY_CHART_STRUCTURE = [
  { pillar: 'Buildings', value: 0 },
  { pillar: 'Pop. Exposure', value: 0 },
  { pillar: 'Access Gain', value: 0 },
  { pillar: 'Green Overlap (m²)', value: 0 },
];

function formatNumberOrUnavailable(
  val: number | null | undefined,
  unit: string,
  unavailableLabel = 'Unavailable',
): string {
  if (val === null || val === undefined) {
    return unavailableLabel;
  }
  return `${Math.round(val).toLocaleString()} ${unit}`;
}

export function Results({
  activeScenario,
  activeSimulation,
  savedProposals,
  draftFeatures,
  onSelectProposalForResults,
  onGenerateAIAdvice,
  onNavigate,
}: ResultsProps) {
  const sim = activeSimulation;
  const matchedProposal = sim
    ? savedProposals.find((p) => p.id === sim.proposal_id) ?? null
    : null;

  const chartData = sim
    ? [
        {
          pillar: 'Buildings',
          value: sim.social.affected_buildings,
        },
        {
          pillar: 'Pop. Exposure',
          value: Math.round(sim.social.estimated_population_exposure ?? 0),
        },
        {
          pillar: 'Access Gain',
          value: Math.round(sim.mobility.net_accessibility_gain ?? 0),
        },
        {
          pillar: 'Green (ha×100)',
          value: Math.round(sim.environment.green_area_overlap_sqm / 100),
        },
      ]
    : EMPTY_CHART_STRUCTURE;

  return (
    <div className="space-y-6">
      {/* Active Simulation Banner or Pending Empty State */}
      {sim ? (
        <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-blue-700">
              Completed PostGIS Simulation · Dataset {sim.metadata.dataset_version}
            </p>
            <h2 className="text-lg font-bold text-slate-900 truncate">
              {sim.proposal_name}
            </h2>
            <p className="text-xs text-slate-600">
              Analysed on {new Date(sim.metadata.analysis_date).toLocaleString()} · Metric CRS{' '}
              {sim.metadata.crs}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {savedProposals.length > 0 && (
              <select
                aria-label="Switch simulated proposal"
                value={sim.proposal_id}
                onChange={(e) => onSelectProposalForResults(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {savedProposals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.has_simulation ? 'Simulation saved' : 'Needs simulation'}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={onGenerateAIAdvice}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap"
            >
              <Bot className="w-4 h-4" />
              <span>Generate AI Mitigation Advice</span>
            </button>
          </div>
        </section>
      ) : (
        <LoadingState
          variant="pending"
          icon={Activity}
          title="No Spatial Simulation Has Been Executed Yet"
          description={
            activeScenario
              ? `Active selection: ${activeScenario.title}. Simulate Plan A or Plan B from the Scenario Library, or draw a custom proposal on the Urban Map to execute PostGIS calculations.`
              : 'Draw a development boundary or transit corridor on the Urban Map, or select a Scenario to run spatial impact calculations.'
          }
          actionLabel={draftFeatures.length > 0 ? 'Inspect Draft on Urban Map' : 'Open Urban Map'}
          onAction={() => onNavigate('map')}
        />
      )}

      {/* Four Impact Pillar Result Cards */}
      <section
        aria-label="Four spatial impact pillars"
        className="grid grid-cols-1 md:grid-cols-2 gap-5"
      >
        {/* Pillar 1: Social Exposure */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">1. Social Exposure</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Potentially affected structures &amp; population overlap (not confirmed displacement).
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
          </div>

          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">
                  Buildings potentially affected
                </dt>
                <dd className="text-[11px] text-slate-500">
                  Count of OSM footprints intersecting proposal
                </dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-slate-900">
                {sim ? `${sim.social.affected_buildings.toLocaleString()} buildings` : 'Pending'}
              </dd>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">
                  Estimated population exposure
                </dt>
                <dd className="text-[11px] text-slate-500">
                  Proportional WorldPop grid overlap
                </dd>
              </div>
              <dd
                className={`font-mono-tabular font-semibold ${
                  sim && sim.social.population_status === 'unavailable'
                    ? 'text-amber-700'
                    : 'text-slate-900'
                }`}
              >
                {sim
                  ? formatNumberOrUnavailable(
                      sim.social.estimated_population_exposure,
                      'persons',
                      'Unavailable (raster pending)',
                    )
                  : 'Pending'}
              </dd>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">
                  Affected building footprint area
                </dt>
                <dd className="text-[11px] text-slate-500">
                  Projected ST_Intersection area (m²)
                </dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-slate-900">
                {sim
                  ? `${Math.round(sim.social.affected_building_area_sqm).toLocaleString()} m²`
                  : 'Pending'}
              </dd>
            </div>
          </dl>

          {sim && <p className="text-[11px] text-slate-500">{sim.social.note}</p>}
        </article>

        {/* Pillar 2: Mobility and Accessibility */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                2. Mobility &amp; Accessibility
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                500m proximity-based station coverage (not pedestrian travel-time routing).
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Navigation className="w-4 h-4" />
            </div>
          </div>

          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">
                  Population near proposed stations
                </dt>
                <dd className="text-[11px] text-slate-500">
                  Deduplicated 500m buffer catchment ({sim?.mobility.proposed_station_count ?? 0} proposed stations)
                </dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-slate-900">
                {sim
                  ? formatNumberOrUnavailable(
                      sim.mobility.population_near_proposed_stations,
                      'persons',
                    )
                  : 'Pending'}
              </dd>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">
                  Population near existing stations
                </dt>
                <dd className="text-[11px] text-slate-500">
                  Baseline coverage ({sim?.mobility.existing_station_count_in_study ?? 0} OSM stops)
                </dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-slate-900">
                {sim
                  ? formatNumberOrUnavailable(
                      sim.mobility.population_near_existing_stations,
                      'persons',
                    )
                  : 'Pending'}
              </dd>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">
                  Net additional accessibility gain
                </dt>
                <dd className="text-[11px] text-slate-500">
                  Newly served population minus existing overlap
                </dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-blue-700">
                {sim
                  ? formatNumberOrUnavailable(sim.mobility.net_accessibility_gain, 'persons')
                  : 'Pending'}
              </dd>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">Buffer distance</dt>
                <dd className="text-[11px] text-slate-500">Projected metric radius</dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-slate-900">
                {sim ? `${sim.mobility.buffer_distance_m} m` : '500 m'}
              </dd>
            </div>
          </dl>

          {sim && <p className="text-[11px] text-slate-500">{sim.mobility.note}</p>}
        </article>

        {/* Pillar 3: Environmental Impact */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                3. Environmental Impact
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Green-space intersection and separate waterbody proximity sensitivity.
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Trees className="w-4 h-4" />
            </div>
          </div>

          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">Affected green area</dt>
                <dd className="text-[11px] text-slate-500">
                  Projected ST_Intersection area (m²)
                </dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-slate-900">
                {sim
                  ? `${Math.round(sim.environment.green_area_overlap_sqm).toLocaleString()} m²`
                  : 'Pending'}
              </dd>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">
                  Percentage of study-area green cover affected
                </dt>
                <dd className="text-[11px] text-slate-500">
                  {sim
                    ? `Out of ${Math.round(sim.environment.total_study_green_area_sqm).toLocaleString()} m² mapped`
                    : 'Share of study-area green cover overlapped'}
                </dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-emerald-700">
                {sim
                  ? `${sim.environment.green_area_affected_percentage.toFixed(2)}%`
                  : 'Pending'}
              </dd>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">
                  Nearest mapped waterbody distance
                </dt>
                <dd className="text-[11px] text-slate-500">
                  Environmental sensitivity indicator (not flood confirmation)
                </dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-slate-900">
                {sim
                  ? sim.environment.nearest_waterbody_distance_m !== null
                    ? `${Math.round(sim.environment.nearest_waterbody_distance_m).toLocaleString()} m`
                    : 'Not mapped'
                  : 'Pending'}
              </dd>
            </div>
          </dl>

          {sim && (
            <p className="text-[11px] text-slate-500">
              {sim.environment.waterbody_sensitivity_note}
            </p>
          )}
        </article>

        {/* Pillar 4: Natural Hazard Vulnerability */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                4. Natural Hazard Vulnerability
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Reports unavailable if verified hazard zones are missing; never substitutes zero.
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-red-50 text-red-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>

          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">Hazard data availability</dt>
                <dd className="text-[11px] text-slate-500">
                  Verified flood-susceptibility layer status
                </dd>
              </div>
              <dd
                className={`font-mono-tabular font-semibold ${
                  sim?.hazards.status === 'available' ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {sim
                  ? sim.hazards.status === 'available'
                    ? 'Available'
                    : 'Unavailable'
                  : 'Unavailable (pending check)'}
              </dd>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">Hazard type</dt>
                <dd className="text-[11px] text-slate-500">
                  Classification from verified source
                </dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-slate-800">
                {sim ? sim.hazards.hazard_type ?? 'None verified' : 'Not yet verified'}
              </dd>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <dt className="font-semibold text-slate-800">Affected hazard area</dt>
                <dd className="text-[11px] text-slate-500">
                  Intersection with verified hazard polygons (m²)
                </dd>
              </div>
              <dd className="font-mono-tabular font-semibold text-slate-800">
                {sim
                  ? formatNumberOrUnavailable(sim.hazards.affected_area_sqm, 'm²')
                  : 'Unavailable'}
              </dd>
            </div>

            <div className="py-2.5">
              <dt className="font-semibold text-slate-800">Status detail</dt>
              <dd className="text-[11px] text-slate-600 mt-1">
                {sim
                  ? sim.hazards.reason
                  : 'Waterbody proximity is tracked separately from verified flood hazard exposure.'}
              </dd>
            </div>
          </dl>
        </article>
      </section>

      {/* Chart & Spatial Map Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section
          aria-label="Impact distribution chart"
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between gap-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {sim ? 'Calculated Impact Overview' : 'Impact Chart (Awaiting Simulation)'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {sim
                ? 'Visual summary of intersecting buildings, population exposure, accessibility gain, and green-space overlap (scaled to 100 m² units).'
                : 'Recharts bar chart ready to bind live PostGIS simulation outputs without fabricated numbers.'}
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="pillar" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar
                  dataKey="value"
                  fill={sim ? '#2563eb' : '#cbd5e1'}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {!sim && (
            <p className="text-xs text-slate-500">
              Zero values shown above indicate an unexecuted simulation framework—not zero real-world impact.
            </p>
          )}
        </section>

        <section
          aria-label="Simulation map result preview"
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between gap-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Spatial Result Map View
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {matchedProposal
                ? `Displaying geometry for "${matchedProposal.name}" over Coimbatore.`
                : `Displays current session geometries (${draftFeatures.length} drawn) over Coimbatore.`}
            </p>
          </div>

          <MapView
            heightClassName="h-64"
            interactiveDrawing={!matchedProposal && draftFeatures.length > 0}
            features={matchedProposal ? [] : draftFeatures}
            staticOverlayGeometry={
              matchedProposal
                ? {
                    geometry: matchedProposal.geometry,
                    color: '#2563eb',
                    label: matchedProposal.name,
                  }
                : null
            }
            compact
            showLegend={false}
          />
        </section>
      </div>

      {/* Data Sources & Analysis Metadata */}
      <section
        aria-label="Data sources and analysis metadata"
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Data Sources &amp; Analysis Metadata
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-1">
            <p className="font-semibold text-slate-800">Coordinate Reference Systems</p>
            <p className="text-slate-600 font-mono-tabular">
              Interchange: EPSG:4326 (WGS 84)
            </p>
            <p className="text-slate-600 font-mono-tabular">
              Metric calculations: {sim?.metadata.crs ?? 'EPSG:32643 (UTM Zone 43N)'}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-1">
            <p className="font-semibold text-slate-800">Source Datasets</p>
            {sim?.metadata.data_sources?.length ? (
              <ul className="text-slate-600 list-disc pl-4 space-y-0.5">
                {sim.metadata.data_sources.map((src) => (
                  <li key={src}>{src}</li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-600">
                OpenStreetMap Coimbatore extracts, WorldPop population grids, and verified hazard layers (where available).
              </p>
            )}
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-1">
            <p className="font-semibold text-slate-800">Assumptions &amp; Limitations</p>
            {sim?.metadata.limitations?.length ? (
              <ul className="text-slate-600 list-disc pl-4 space-y-0.5">
                {sim.metadata.limitations.slice(0, 3).map((lim) => (
                  <li key={lim}>{lim}</li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-600">
                500m mobility buffer uses straight-line Euclidean distance in projected metres. Results are preliminary estimates, not regulatory clearance.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
