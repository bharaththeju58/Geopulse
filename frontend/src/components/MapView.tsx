
import L from 'leaflet';
import 'leaflet-draw';
import { AlertTriangle, Compass, LocateFixed, Minus, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GeoJSON as LeafletGeoJSON,
  ImageOverlay,
  MapContainer,
  ScaleControl,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import type {
  DrawingToolMode,
  DrawnFeatureRecord,
  GeoJsonFeatureCollection,
  GeoJsonGeometry,
} from '../types';
import {
  COIMBATORE_CENTER,
  COIMBATORE_DEFAULT_ZOOM,
  calculatePolygonAreaSqm,
  calculatePolylineLengthKm,
  countGeometryVertices,
} from '../utils/geojson';
import {
  createStationDivIcon,
  ensureLeafletDrawCompatibility,
} from '../utils/leafletConfig';

ensureLeafletDrawCompatibility();

export interface MapViewportState {
  lat: number;
  lng: number;
  zoom: number;
  bbox: [number, number, number, number];
}

interface MapViewProps {
  heightClassName?: string;
  interactiveDrawing?: boolean;
  basemapVisible?: boolean;
  activeTool?: DrawingToolMode;
  finishCommand?: number;
  onToolComplete?: () => void;
  features?: DrawnFeatureRecord[];
  onFeaturesChange?: (features: DrawnFeatureRecord[]) => void;
  selectedFeatureId?: string | null;
  onSelectFeature?: (featureId: string | null) => void;
  showZoneLayer?: boolean;
  showRouteLayer?: boolean;
  showStationLayer?: boolean;
  showPopulationHeatmap?: boolean;
  backendLayerData?: Record<string, GeoJsonFeatureCollection>;
  staticOverlayGeometry?: {
    geometry: GeoJsonGeometry;
    color?: string;
    label?: string;
  } | null;
  onViewportChange?: (viewport: MapViewportState) => void;
  showLegend?: boolean;
  compact?: boolean;
}

function getMapBbox(map: L.Map): [number, number, number, number] {
  const b = map.getBounds();
  return [
    Number(b.getWest().toFixed(5)),
    Number(b.getSouth().toFixed(5)),
    Number(b.getEast().toFixed(5)),
    Number(b.getNorth().toFixed(5)),
  ];
}

function MapViewportController({
  zoomCommand,
  resetCommand,
  onViewportChange,
}: {
  zoomCommand: { delta: number; seq: number };
  resetCommand: number;
  onViewportChange?: (viewport: MapViewportState) => void;
}) {
  const map = useMap();

  useEffect(() => {
    const center = map.getCenter();
    onViewportChange?.({
      lat: Number(center.lat.toFixed(4)),
      lng: Number(center.lng.toFixed(4)),
      zoom: map.getZoom(),
      bbox: getMapBbox(map),
    });
    // Emit initial viewport bounds once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  useMapEvents({
    moveend() {
      const center = map.getCenter();
      onViewportChange?.({
        lat: Number(center.lat.toFixed(4)),
        lng: Number(center.lng.toFixed(4)),
        zoom: map.getZoom(),
        bbox: getMapBbox(map),
      });
    },
    zoomend() {
      const center = map.getCenter();
      onViewportChange?.({
        lat: Number(center.lat.toFixed(4)),
        lng: Number(center.lng.toFixed(4)),
        zoom: map.getZoom(),
        bbox: getMapBbox(map),
      });
    },
  });

  useEffect(() => {
    if (zoomCommand.seq === 0) return;
    if (zoomCommand.delta > 0) {
      map.zoomIn();
    } else {
      map.zoomOut();
    }
  }, [map, zoomCommand]);

  useEffect(() => {
    if (resetCommand === 0) return;
    map.setView(COIMBATORE_CENTER, COIMBATORE_DEFAULT_ZOOM, { animate: true });
  }, [map, resetCommand]);

  return null;
}

function layerToGeoJsonGeometry(layer: L.Layer): GeoJsonPointOrLineOrPoly | null {
  if (layer instanceof L.Marker) {
    const latLng = layer.getLatLng();
    return {
      type: 'Point',
      coordinates: [Number(latLng.lng.toFixed(6)), Number(latLng.lat.toFixed(6))],
    };
  }

  if (layer instanceof L.Polygon) {
    const latLngs = layer.getLatLngs();
    const outer = Array.isArray(latLngs[0])
      ? (latLngs[0] as L.LatLng[])
      : (latLngs as L.LatLng[]);

    const ring: [number, number][] = outer.map((pt) => [
      Number(pt.lng.toFixed(6)),
      Number(pt.lat.toFixed(6)),
    ]);

    if (ring.length > 0) {
      const first = ring[0];
      const last = ring[ring.length - 1];

      if (first[0] !== last[0] || first[1] !== last[1]) {
        ring.push([first[0], first[1]]);
      }
    }

    return {
      type: 'Polygon',
      coordinates: [ring],
    };
  }

  if (layer instanceof L.Polyline) {
    const latLngs = layer.getLatLngs() as L.LatLng[];
    const coords: [number, number][] = latLngs.map((pt) => [
      Number(pt.lng.toFixed(6)),
      Number(pt.lat.toFixed(6)),
    ]);

    return {
      type: 'LineString',
      coordinates: coords,
    };
  }

  return null;
}

type GeoJsonPointOrLineOrPoly =
  | { type: 'Point'; coordinates: [number, number] }
  | { type: 'LineString'; coordinates: [number, number][] }
  | { type: 'Polygon'; coordinates: [number, number][][] };

function createRecordFromLayer(
  layer: L.Layer,
  existingId?: string,
  indexSeed = 1,
): DrawnFeatureRecord | null {
  const geometry = layerToGeoJsonGeometry(layer);
  if (!geometry) return null;

  const id =
    existingId ?? `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (geometry.type === 'Polygon') {
    return {
      id,
      label: `Proposed Zone #${indexSeed}`,
      category: 'development_zone',
      geometry,
      areaSqm: calculatePolygonAreaSqm(geometry.coordinates),
      vertexCount: countGeometryVertices(geometry),
      createdAt: new Date().toISOString(),
      persistenceStatus: 'temporary_local',
    };
  }

  if (geometry.type === 'LineString') {
    return {
      id,
      label: `Transit Route #${indexSeed}`,
      category: 'transit_route',
      geometry,
      lengthKm: calculatePolylineLengthKm(geometry.coordinates),
      vertexCount: countGeometryVertices(geometry),
      createdAt: new Date().toISOString(),
      persistenceStatus: 'temporary_local',
    };
  }

  return {
    id,
    label: `Station S${indexSeed}`,
    category: 'transit_station',
    geometry,
    vertexCount: 1,
    createdAt: new Date().toISOString(),
    persistenceStatus: 'temporary_local',
  };
}

function LeafletDrawBridge({
  activeTool,
  finishCommand = 0,
  onToolComplete,
  features,
  onFeaturesChange,
  selectedFeatureId,
  onSelectFeature,
  showZoneLayer,
  showRouteLayer,
  showStationLayer,
}: {
  activeTool: DrawingToolMode;
  finishCommand?: number;
  onToolComplete?: () => void;
  features: DrawnFeatureRecord[];
  onFeaturesChange?: (features: DrawnFeatureRecord[]) => void;
  selectedFeatureId?: string | null;
  onSelectFeature?: (featureId: string | null) => void;
  showZoneLayer: boolean;
  showRouteLayer: boolean;
  showStationLayer: boolean;
}) {
  const map = useMap();
  const featureGroupRef = useRef<L.FeatureGroup>(new L.FeatureGroup());
  const layerIdMapRef = useRef<Map<L.Layer, string>>(new Map());
  const featuresRef = useRef(features);
  featuresRef.current = features;

  const activeHandlerRef = useRef<
    | L.Draw.Polygon
    | L.Draw.Polyline
    | L.Draw.Marker
    | L.EditToolbar.Edit
    | L.EditToolbar.Delete
    | null
  >(null);

  useEffect(() => {
    const group = featureGroupRef.current;
    group.addTo(map);

    return () => {
      group.removeFrom(map);
    };
  }, [map]);

  useEffect(() => {
    if (activeTool === 'edit' || activeTool === 'delete') {
      return;
    }

    const group = featureGroupRef.current;
    group.clearLayers();
    layerIdMapRef.current.clear();

    let stationCounter = 0;

    features.forEach((feat) => {
      let layer: L.Layer | null = null;
      const isSelected = feat.id === selectedFeatureId;

      if (feat.geometry.type === 'Polygon' && showZoneLayer) {
        const latLngRing = feat.geometry.coordinates[0].map(
          ([lng, lat]) => [lat, lng] as [number, number],
        );

        layer = L.polygon(latLngRing, {
          color: isSelected ? '#1d4ed8' : '#2563eb',
          weight: isSelected ? 3 : 2,
          fillOpacity: isSelected ? 0.28 : 0.16,
        });
      } else if (feat.geometry.type === 'LineString' && showRouteLayer) {
        const latLngLine = feat.geometry.coordinates.map(
          ([lng, lat]) => [lat, lng] as [number, number],
        );

        layer = L.polyline(latLngLine, {
          color: isSelected ? '#c2410c' : '#ea580c',
          weight: isSelected ? 5 : 3.5,
        });
      } else if (feat.geometry.type === 'Point' && showStationLayer) {
        stationCounter += 1;
        const [lng, lat] = feat.geometry.coordinates;

        layer = L.marker([lat, lng], {
          icon: createStationDivIcon(stationCounter),
        });
      }

      if (layer) {
        layer.on('click', (event) => {
          L.DomEvent.stopPropagation(event);
          onSelectFeature?.(feat.id);
        });

        layerIdMapRef.current.set(layer, feat.id);
        group.addLayer(layer);
      }
    });
  }, [
    features,
    selectedFeatureId,
    showZoneLayer,
    showRouteLayer,
    showStationLayer,
    activeTool,
    onSelectFeature,
  ]);

  useEffect(() => {
    const group = featureGroupRef.current;

    const handleCreated = (event: L.LeafletEvent) => {
      const drawEvent = event as L.DrawEvents.Created;
      const newLayer = drawEvent.layer;
      const current = featuresRef.current;
      const created = createRecordFromLayer(newLayer, undefined, current.length + 1);

      if (created) {
        onFeaturesChange?.([...current, created]);
        onSelectFeature?.(created.id);
      }

      onToolComplete?.();
    };

    const handleEdited = () => {
      const updatedList: DrawnFeatureRecord[] = [];
      let idx = 1;

      group.eachLayer((layer) => {
        const existingId = layerIdMapRef.current.get(layer);
        const existing = featuresRef.current.find((f) => f.id === existingId);
        const rec = createRecordFromLayer(layer, existingId, idx);

        if (rec) {
          if (existing) {
            rec.label = existing.label;
          }

          updatedList.push(rec);
          idx += 1;
        }
      });

      onFeaturesChange?.(updatedList);
    };

    const handleDeleted = (event: L.LeafletEvent) => {
      const delEvent = event as L.DrawEvents.Deleted;
      const removedIds = new Set<string>();

      delEvent.layers.eachLayer((layer) => {
        const id = layerIdMapRef.current.get(layer);
        if (id) removedIds.add(id);
      });

      const remaining = featuresRef.current.filter((f) => !removedIds.has(f.id));
      onFeaturesChange?.(remaining);

      if (selectedFeatureId && removedIds.has(selectedFeatureId)) {
        onSelectFeature?.(null);
      }
    };

    map.on(L.Draw.Event.CREATED, handleCreated);
    map.on(L.Draw.Event.EDITED, handleEdited);
    map.on(L.Draw.Event.DELETED, handleDeleted);

    return () => {
      map.off(L.Draw.Event.CREATED, handleCreated);
      map.off(L.Draw.Event.EDITED, handleEdited);
      map.off(L.Draw.Event.DELETED, handleDeleted);
    };
  }, [map, onFeaturesChange, onSelectFeature, onToolComplete, selectedFeatureId]);

  useEffect(() => {
    const previousHandler = activeHandlerRef.current;

    if (previousHandler) {
      if ('save' in previousHandler && typeof previousHandler.save === 'function') {
        previousHandler.save();
      }

      previousHandler.disable();
      activeHandlerRef.current = null;
    }

    const drawMap = map as unknown as L.DrawMap;

    if (activeTool === 'polygon') {
      const handler = new L.Draw.Polygon(drawMap, {
        allowIntersection: false,
        showArea: false,
        shapeOptions: {
          color: '#2563eb',
          weight: 2,
          fillOpacity: 0.2,
        },
      });

      handler.enable();
      activeHandlerRef.current = handler;
    } else if (activeTool === 'polyline') {
      const handler = new L.Draw.Polyline(drawMap, {
        shapeOptions: {
          color: '#ea580c',
          weight: 4,
        },
      });

      handler.enable();
      activeHandlerRef.current = handler;
    } else if (activeTool === 'marker') {
      const stationIndex =
        featuresRef.current.filter((f) => f.category === 'transit_station').length + 1;

      const handler = new L.Draw.Marker(drawMap, {
        icon: createStationDivIcon(stationIndex),
      });

      handler.enable();
      activeHandlerRef.current = handler;
    } else if (activeTool === 'edit') {
      const handler = new L.EditToolbar.Edit(drawMap, {
        featureGroup: featureGroupRef.current,
      });

      handler.enable();
      activeHandlerRef.current = handler;
    } else if (activeTool === 'delete') {
      const handler = new L.EditToolbar.Delete(drawMap, {
        featureGroup: featureGroupRef.current,
      });

      handler.enable();
      activeHandlerRef.current = handler;
    }

    return () => {
      const currentHandler = activeHandlerRef.current;

      if (currentHandler) {
        currentHandler.disable();
        activeHandlerRef.current = null;
      }
    };
  }, [activeTool, map]);

  useEffect(() => {
    if (finishCommand === 0) return;

    const handler = activeHandlerRef.current as
      | (L.Draw.Polygon & { completeShape?: () => void })
      | (L.Draw.Polyline & { completeShape?: () => void })
      | null;

    if (handler && typeof handler.completeShape === 'function') {
      handler.completeShape();
    }
  }, [finishCommand]);

  return null;
}

const LAYER_STYLES: Record<string, L.PathOptions> = {
  buildings: { color: '#475569', weight: 1, fillOpacity: 0.22 },
  roads: { color: '#64748b', weight: 2, opacity: 0.75 },
  green_spaces: { color: '#16a34a', weight: 1.5, fillOpacity: 0.32 },
  waterbodies: { color: '#0284c7', weight: 2, fillOpacity: 0.38 },
  population_grids: { color: '#d97706', weight: 1, fillOpacity: 0.2 },
  hazard_zones: { color: '#dc2626', weight: 1.5, fillOpacity: 0.3 },
};

export function MapView({
  heightClassName = 'h-[480px] lg:h-[600px]',
  interactiveDrawing = false,
  basemapVisible = true,
  activeTool = 'none',
  finishCommand = 0,
  onToolComplete,
  features = [],
  onFeaturesChange,
  selectedFeatureId = null,
  onSelectFeature,
  showZoneLayer = true,
  showRouteLayer = true,
  showStationLayer = true,
  showPopulationHeatmap = false,
  backendLayerData = {},
  staticOverlayGeometry = null,
  onViewportChange,
  showLegend = true,
  compact = false,
}: MapViewProps) {
  const [tileError, setTileError] = useState(false);
  const [zoomCommand, setZoomCommand] = useState({ delta: 0, seq: 0 });
  const [resetCommand, setResetCommand] = useState(0);

  const tileEventHandlers = useMemo(
    () => ({
      tileerror: () => setTileError(true),
      tileload: () => setTileError(false),
    }),
    [],
  );

  return (
    <div
      data-testid="geopulse-map-container"
      className={`relative w-full ${heightClassName} rounded-xl border border-slate-200 bg-slate-100 overflow-hidden`}
    >
      <MapContainer
        center={COIMBATORE_CENTER}
        zoom={COIMBATORE_DEFAULT_ZOOM}
        zoomControl={false}
        className="w-full h-full"
        scrollWheelZoom={!compact}
      >
        {basemapVisible && (
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={tileEventHandlers}
          />
        )}

        {/* Population heatmap image from the Render backend */}
        {showPopulationHeatmap && (
          <ImageOverlay
            url="https://geopulse-cg9b.onrender.com/api/population/heatmap.png"
            bounds={[
              [10.218750161775692, 76.6554163854488],
              [11.407083490326464, 77.297916382904],
            ]}
            opacity={0.85}
            zIndex={350}
          />
        )}

        <ScaleControl position="bottomleft" imperial={false} />

        <MapViewportController
          zoomCommand={zoomCommand}
          resetCommand={resetCommand}
          onViewportChange={onViewportChange}
        />

        {/* Render viewport-clipped backend PostGIS GeoJSON layers */}
        {Object.entries(backendLayerData).map(([layerId, collection]) => {
          if (layerId === 'population_grids' || !collection?.features?.length) {
            return null;
          }

          return (
            <LeafletGeoJSON
              key={`${layerId}-${collection.count ?? collection.features.length}`}
              data={collection as unknown as GeoJSON.GeoJsonObject}
              style={() => LAYER_STYLES[layerId] ?? { color: '#334155', weight: 1.5 }}
              pointToLayer={(_feature, latlng) =>
                L.circleMarker(latlng, {
                  radius: 5,
                  color: '#0f766e',
                  fillColor: '#14b8a6',
                  fillOpacity: 0.85,
                  weight: 1.5,
                })
              }
              onEachFeature={(feature, layer) => {
                const name = String(feature.properties?.name || layerId);
                layer.bindTooltip(name, { sticky: true });
              }}
            />
          );
        })}

        {/* Optional static proposal overlay for Results / Comparison maps */}
        {staticOverlayGeometry && (
          <LeafletGeoJSON
            key={`${staticOverlayGeometry.label ?? 'overlay'}-${JSON.stringify(staticOverlayGeometry.geometry).slice(0, 48)}`}
            data={staticOverlayGeometry.geometry as unknown as GeoJSON.GeoJsonObject}
            style={{
              color: staticOverlayGeometry.color ?? '#2563eb',
              weight: 3,
              fillOpacity: 0.25,
            }}
          />
        )}

        {interactiveDrawing && (
          <LeafletDrawBridge
            activeTool={activeTool}
            finishCommand={finishCommand}
            onToolComplete={onToolComplete}
            features={features}
            onFeaturesChange={onFeaturesChange}
            selectedFeatureId={selectedFeatureId}
            onSelectFeature={onSelectFeature}
            showZoneLayer={showZoneLayer}
            showRouteLayer={showRouteLayer}
            showStationLayer={showStationLayer}
          />
        )}
      </MapContainer>

      {(!basemapVisible || tileError) && (
        <div className="absolute top-3 left-3 z-20 max-w-xs rounded-lg bg-white/95 border border-slate-200 px-3 py-2 shadow-sm flex items-start gap-2 text-xs text-slate-700">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            {!basemapVisible
              ? 'OpenStreetMap basemap is hidden. Enable it in Map Layers to display street tiles.'
              : 'Map tiles could not be loaded in this environment. Reference grid and drawing tools remain active.'}
          </span>
        </div>
      )}

      <div className="absolute top-3 right-3 z-20 flex flex-col gap-1 bg-white border border-slate-200 rounded-lg shadow-sm p-1">
        <button
          type="button"
          onClick={() => setZoomCommand((prev) => ({ delta: 1, seq: prev.seq + 1 }))}
          aria-label="Zoom in"
          title="Zoom in"
          className="p-2 rounded-md text-slate-700 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Plus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setZoomCommand((prev) => ({ delta: -1, seq: prev.seq + 1 }))}
          aria-label="Zoom out"
          title="Zoom out"
          className="p-2 rounded-md text-slate-700 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Minus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setResetCommand((prev) => prev + 1)}
          aria-label="Reset map view to Coimbatore"
          title="Reset view to Coimbatore"
          className="p-2 rounded-md text-slate-700 hover:bg-slate-100 hover:text-slate-900 border-t border-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
      </div>

      {showLegend && !compact && (
        <aside
          aria-label="Map legend"
          className="absolute bottom-3 right-3 z-20 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg shadow-sm px-3 py-2.5 text-xs space-y-1.5"
        >
          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
            <Compass className="w-3.5 h-3.5 text-blue-600" />
            <span>Legend</span>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-slate-700">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-2.5 rounded-xs bg-blue-600/30 border border-blue-600 shrink-0" />
              <span>Proposed Zone</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-orange-600 shrink-0" />
              <span>Transit Route</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
              <span>Proposed Station</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-3 h-2.5 rounded-xs bg-emerald-600/30 border border-emerald-600 shrink-0" />
              <span>Green Spaces</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-3 h-2.5 rounded-xs bg-sky-600/30 border border-sky-600 shrink-0" />
              <span>Waterbodies</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-600 shrink-0" />
              <span>Existing Transit</span>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
