import {
  Activity,
  AlertCircle,
  Compass,
  Info,
  MapPin,
  Pentagon,
  Route,
  Save,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DrawingToolbar } from '../components/DrawingToolbar';
import { LayerPanel } from '../components/LayerPanel';
import { MapView, type MapViewportState } from '../components/MapView';
import type {
  BackendHealthStatus,
  DrawingToolMode,
  DrawnFeatureRecord,
  GeoJsonFeatureCollection,
  MapLayerConfig,
  PageId,
  SavedProposal,
} from '../types';
import {
  COIMBATORE_CENTER,
  COIMBATORE_DEFAULT_ZOOM,
  formatAreaPreview,
  formatLengthPreview,
} from '../utils/geojson';

interface UrbanMapProps {
  layers: MapLayerConfig[];
  basemapVisible: boolean;
  onToggleBasemap: () => void;
  onToggleLayer: (layerId: string, bbox?: [number, number, number, number]) => void;
  onSetAllLayers: (visible: boolean, bbox?: [number, number, number, number]) => void;
  features: DrawnFeatureRecord[];
  onFeaturesChange: (features: DrawnFeatureRecord[]) => void;
  draftProposalName: string;
  onDraftProposalNameChange: (value: string) => void;
  backendHealth: BackendHealthStatus;
  backendLayerData: Record<string, GeoJsonFeatureCollection>;
  loadingLayerIds: string[];
  onSyncVisibleLayers: (bbox?: [number, number, number, number]) => void;
  onSaveProposal: (name: string) => Promise<SavedProposal | null>;
  onSimulateProposal: (name: string) => Promise<void>;
  busyAction: string | null;
  onNavigate: (page: PageId) => void;
}

export function UrbanMap({
  layers,
  basemapVisible,
  onToggleBasemap,
  onToggleLayer,
  onSetAllLayers,
  features,
  onFeaturesChange,
  draftProposalName,
  onDraftProposalNameChange,
  backendHealth,
  backendLayerData,
  loadingLayerIds,
  onSyncVisibleLayers,
  onSaveProposal,
  onSimulateProposal,
  busyAction,
  onNavigate,
}: UrbanMapProps) {
  const [activeTool, setActiveTool] = useState<DrawingToolMode>('none');
  const [finishCommand, setFinishCommand] = useState(0);
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<MapViewportState>({
    lat: COIMBATORE_CENTER[0],
    lng: COIMBATORE_CENTER[1],
    zoom: COIMBATORE_DEFAULT_ZOOM,
    bbox: [76.91, 10.97, 77.01, 11.06],
  });
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const lastSyncedBboxRef = useRef<string>('');

  const zoneLayerVisible = layers.find((l) => l.id === 'proposed_zones')?.visible ?? true;
  const routeLayerVisible = layers.find((l) => l.id === 'proposed_routes')?.visible ?? true;
  const stationLayerVisible = layers.find((l) => l.id === 'proposed_stations')?.visible ?? true;
  const populationHeatmapVisible =
    layers.find((l) => l.id === 'population_grids')?.visible ?? false;

  const selectedFeature =
    features.find((f) => f.id === selectedFeatureId) ??
    (features.length > 0 ? features[features.length - 1] : null);

  useEffect(() => {
    if (!backendHealth.databaseConnected) return;
    const bboxKey = viewport.bbox.join(',');
    if (bboxKey === lastSyncedBboxRef.current) return;
    lastSyncedBboxRef.current = bboxKey;
    onSyncVisibleLayers(viewport.bbox);
  }, [backendHealth.databaseConnected, viewport.bbox, onSyncVisibleLayers]);

  const handleClearAll = () => {
    setActiveTool('none');
    setSelectedFeatureId(null);
    onFeaturesChange([]);
    setActionNotice('Drawings cleared from the map workspace.');
  };

  const handleDeleteSingle = (id: string) => {
    const remaining = features.filter((f) => f.id !== id);
    onFeaturesChange(remaining);
    if (selectedFeatureId === id) {
      setSelectedFeatureId(null);
    }
  };

  const handleSave = async () => {
    setActionNotice(null);
    const saved = await onSaveProposal(draftProposalName);
    if (saved) {
      setActionNotice(`Proposal "${saved.name}" saved to PostgreSQL/PostGIS.`);
    }
  };

  const handleSimulate = async () => {
    setActionNotice(null);
    await onSimulateProposal(draftProposalName);
  };

  const isBusy = busyAction === 'save_proposal' || busyAction === 'simulate';

  return (
    <div className="space-y-4">
      {/* Map Toolbar & Drawing Controls */}
      <DrawingToolbar
        activeTool={activeTool}
        onSelectTool={(tool) => {
          setActionNotice(null);
          setActiveTool(tool);
        }}
        onFinishShape={() => setFinishCommand((prev) => prev + 1)}
        onClearAll={handleClearAll}
        featureCount={features.length}
      />

      {actionNotice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>{actionNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-emerald-800 hover:underline font-medium shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main GIS Workspace: Map + Side Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Map Column */}
        <div className="xl:col-span-8 space-y-3">
          <MapView
            heightClassName="h-[440px] sm:h-[540px] xl:h-[620px]"
            interactiveDrawing
            basemapVisible={basemapVisible}
            activeTool={activeTool}
            finishCommand={finishCommand}
            onToolComplete={() => setActiveTool('none')}
            features={features}
            onFeaturesChange={onFeaturesChange}
            selectedFeatureId={selectedFeature?.id ?? null}
            onSelectFeature={setSelectedFeatureId}
            showZoneLayer={zoneLayerVisible}
            showRouteLayer={routeLayerVisible}
            showStationLayer={stationLayerVisible}
            showPopulationHeatmap={populationHeatmapVisible}
            backendLayerData={backendLayerData}
            onViewportChange={setViewport}
          />

          {/* Map Status Bar */}
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <Compass className="w-3.5 h-3.5 text-blue-600" />
                <span>Coimbatore Study View</span>
              </span>
              <span className="font-mono-tabular">
                Center: {viewport.lat.toFixed(4)}° N, {viewport.lng.toFixed(4)}° E
              </span>
              <span className="font-mono-tabular">Zoom: {viewport.zoom}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Tool: <strong className="text-slate-900 capitalize">{activeTool}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                Geometries: <strong className="text-slate-900">{features.length}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">GeoJSON [lng, lat]</span>
            </div>
          </div>
        </div>

        {/* Right GIS Control Column: Layer Panel + Feature Inspector */}
        <div className="xl:col-span-4 space-y-4">
          <LayerPanel
            layers={layers}
            basemapVisible={basemapVisible}
            onToggleBasemap={onToggleBasemap}
            onToggleLayer={(id) => onToggleLayer(id, viewport.bbox)}
            onSetAllLayers={(vis) => onSetAllLayers(vis, viewport.bbox)}
            loadingLayerIds={loadingLayerIds}
          />

          {/* Selected Feature & Proposal Submission Panel */}
          <section
            aria-label="Proposal builder and feature inspector"
            className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-blue-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Proposal &amp; Feature Inspector
                </h2>
              </div>
              <span className="text-xs text-slate-500 font-mono-tabular">
                {features.length} drawn
              </span>
            </div>

            {features.length === 0 || !selectedFeature ? (
              <div className="text-xs text-slate-600 space-y-2 py-2">
                <p>
                  No proposal geometry is drawn yet. Use{' '}
                  <strong>Draw Polygon</strong>, <strong>Draw Route</strong>, or{' '}
                  <strong>Add Station</strong> above, or load a prebuilt plan from the{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('scenarios')}
                    className="text-blue-600 hover:underline font-semibold"
                  >
                    Scenario Library
                  </button>
                  .
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Proposal Title Input */}
                <div className="space-y-1">
                  <label
                    htmlFor="proposal-name-input"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Proposal Name
                  </label>
                  <input
                    id="proposal-name-input"
                    type="text"
                    value={draftProposalName}
                    onChange={(e) => onDraftProposalNameChange(e.target.value)}
                    placeholder="e.g., Gandhipuram Transit Link Plan A"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {/* Feature selector list when multiple drafts exist */}
                {features.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {features.map((feat) => (
                      <button
                        key={feat.id}
                        type="button"
                        onClick={() => setSelectedFeatureId(feat.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          feat.id === selectedFeature.id
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {feat.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-slate-900 min-w-0">
                      {selectedFeature.geometry.type === 'Polygon' && (
                        <Pentagon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      )}
                      {selectedFeature.geometry.type === 'LineString' && (
                        <Route className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      )}
                      {selectedFeature.geometry.type === 'Point' && (
                        <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      )}
                      <span className="truncate">{selectedFeature.label}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSingle(selectedFeature.id)}
                      aria-label={`Remove ${selectedFeature.label}`}
                      className="p-1 rounded text-slate-400 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <dl className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div>
                      <dt className="text-slate-500">GeoJSON Type</dt>
                      <dd className="font-mono-tabular font-semibold text-slate-800">
                        {selectedFeature.geometry.type}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Vertices</dt>
                      <dd className="font-mono-tabular font-semibold text-slate-800">
                        {selectedFeature.vertexCount}
                      </dd>
                    </div>
                    {typeof selectedFeature.areaSqm === 'number' && (
                      <div className="col-span-2">
                        <dt className="text-slate-500">
                          Preview Area (Authoritative PostGIS ST_Area on Save)
                        </dt>
                        <dd className="font-mono-tabular font-semibold text-blue-700">
                          {formatAreaPreview(selectedFeature.areaSqm)} (
                          {Math.round(selectedFeature.areaSqm).toLocaleString()} m²)
                        </dd>
                      </div>
                    )}
                    {typeof selectedFeature.lengthKm === 'number' && (
                      <div className="col-span-2">
                        <dt className="text-slate-500">
                          Preview Route Length (Client Geodesic Estimate)
                        </dt>
                        <dd className="font-mono-tabular font-semibold text-amber-700">
                          {formatLengthPreview(selectedFeature.lengthKm)}
                        </dd>
                      </div>
                    )}
                    {selectedFeature.geometry.type === 'Point' && (
                      <div className="col-span-2">
                        <dt className="text-slate-500">Coordinates [lng, lat]</dt>
                        <dd className="font-mono-tabular font-semibold text-slate-800">
                          [{selectedFeature.geometry.coordinates[0]},{' '}
                          {selectedFeature.geometry.coordinates[1]}]
                        </dd>
                      </div>
                    )}
                  </dl>

                  <details className="pt-1">
                    <summary className="cursor-pointer text-[11px] font-medium text-blue-600 hover:text-blue-700">
                      Inspect GeoJSON Payload (EPSG:4326)
                    </summary>
                    <pre className="mt-2 p-2 rounded bg-slate-900 text-slate-100 text-[10px] font-mono-tabular overflow-x-auto max-h-36">
                      {JSON.stringify(
                        {
                          type: 'Feature',
                          properties: {
                            label: selectedFeature.label,
                            category: selectedFeature.category,
                            persistence: selectedFeature.persistenceStatus,
                          },
                          geometry: selectedFeature.geometry,
                        },
                        null,
                        2,
                      )}
                    </pre>
                  </details>
                </div>

                {!backendHealth.databaseConnected && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
                    Backend / PostGIS is not running in this environment. Saving or simulating will return a connection notice until FastAPI starts.
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleSave()}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5 text-blue-600" />
                    <span>{busyAction === 'save_proposal' ? 'Saving...' : 'Save Proposal'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleSimulate()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>
                      {busyAction === 'simulate' ? 'Simulating...' : 'Run Spatial Simulation'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
