import { Eye, EyeOff, Layers } from 'lucide-react';
import type { MapLayerConfig } from '../types';

interface LayerPanelProps {
  layers: MapLayerConfig[];
  basemapVisible: boolean;
  onToggleBasemap: () => void;
  onToggleLayer: (layerId: string) => void;
  onSetAllLayers: (visible: boolean) => void;
  loadingLayerIds?: string[];
}

export function LayerPanel({
  layers,
  basemapVisible,
  onToggleBasemap,
  onToggleLayer,
  onSetAllLayers,
  loadingLayerIds = [],
}: LayerPanelProps) {
  const activeCount = layers.filter((layer) => layer.visible).length;

  return (
    <section
      aria-label="Map layer controls"
      className="bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-blue-600 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900 truncate">Map Layers</h2>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {activeCount}/{layers.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onSetAllLayers(true)}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 px-2 py-1 rounded-md hover:bg-blue-50 whitespace-nowrap"
          >
            All on
          </button>
          <button
            type="button"
            onClick={() => onSetAllLayers(false)}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded-md hover:bg-slate-100 whitespace-nowrap"
          >
            Hide all
          </button>
        </div>
      </div>

      <div className="p-3 space-y-3 max-h-[380px] overflow-y-auto">
        {/* Live Basemap toggle clearly separated from analytical datasets */}
        <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-2.5">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={basemapVisible}
              onChange={onToggleBasemap}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  OpenStreetMap Basemap
                </span>
                <span className="text-[11px] font-medium text-emerald-700 whitespace-nowrap">
                  Live tiles
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Visual reference basemap centered on Coimbatore.
              </p>
            </div>
          </label>
        </div>

        <div className="space-y-1.5">
          {layers.map((layer) => {
            const isLoading = loadingLayerIds.includes(layer.id);
            return (
              <label
                key={layer.id}
                className="flex items-start gap-2.5 p-2 rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50/80 cursor-pointer transition-colors"
              >
                <input
                  type="checkbox"
                  checked={layer.visible}
                  onChange={() => onToggleLayer(layer.id)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: layer.color }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-slate-800 truncate">
                        {layer.name}
                      </span>
                    </div>
                    <span className="text-slate-400 shrink-0" aria-hidden="true">
                      {layer.visible ? (
                        <Eye className="w-3.5 h-3.5 text-blue-600" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    {layer.geometryType} ·{' '}
                    {isLoading
                      ? 'Fetching viewport...'
                      : typeof layer.featureCount === 'number'
                        ? `${layer.featureCount.toLocaleString()} features · ${layer.availabilityLabel}`
                        : layer.availabilityLabel}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    </section>
  );
}
