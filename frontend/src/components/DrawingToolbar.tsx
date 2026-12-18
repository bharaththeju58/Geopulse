import {
  MapPin,
  Pencil,
  Pentagon,
  Route,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { DrawingToolMode } from '../types';

interface DrawingToolbarProps {
  activeTool: DrawingToolMode;
  onSelectTool: (tool: DrawingToolMode) => void;
  onFinishShape?: () => void;
  onClearAll: () => void;
  featureCount: number;
}

const TOOL_HINTS: Record<DrawingToolMode, string> = {
  none: 'Select a drawing tool to sketch a temporary development zone, transit route, or station marker.',
  polygon:
    'Polygon active: Click map vertices to outline a development zone, then click Finish Shape or the first vertex.',
  polyline:
    'Polyline active: Click points along a corridor to draw a transit route, then click Finish Shape or double-click.',
  marker:
    'Station Marker active: Click any location on the map to place a proposed transit station pin.',
  edit: 'Edit mode active: Drag vertex handles on existing temporary shapes, then click Finish Editing to commit locally.',
  delete: 'Delete mode active: Click any temporary shape on the map to remove it from local session state.',
};

export function DrawingToolbar({
  activeTool,
  onSelectTool,
  onFinishShape,
  onClearAll,
  featureCount,
}: DrawingToolbarProps) {
  const toggleTool = (tool: DrawingToolMode) => {
    onSelectTool(activeTool === tool ? 'none' : tool);
  };

  const canFinishShape = activeTool === 'polygon' || activeTool === 'polyline';

  return (
    <section
      aria-label="GIS drawing tools"
      className="bg-white border border-slate-200 rounded-xl shadow-xs p-3.5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleTool('polygon')}
            aria-pressed={activeTool === 'polygon'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTool === 'polygon'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
            }`}
          >
            <Pentagon className="w-3.5 h-3.5" />
            <span>Draw Polygon</span>
          </button>

          <button
            type="button"
            onClick={() => toggleTool('polyline')}
            aria-pressed={activeTool === 'polyline'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTool === 'polyline'
                ? 'bg-amber-600 text-white'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            <span>Draw Route</span>
          </button>

          <button
            type="button"
            onClick={() => toggleTool('marker')}
            aria-pressed={activeTool === 'marker'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTool === 'marker'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Add Station</span>
          </button>

          <span className="h-5 w-px bg-slate-200 hidden sm:inline-block" aria-hidden="true" />

          <button
            type="button"
            onClick={() => toggleTool('edit')}
            disabled={featureCount === 0}
            aria-pressed={activeTool === 'edit'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-45 disabled:cursor-not-allowed ${
              activeTool === 'edit'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{activeTool === 'edit' ? 'Finish Editing' : 'Edit'}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleTool('delete')}
            disabled={featureCount === 0}
            aria-pressed={activeTool === 'delete'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-45 disabled:cursor-not-allowed ${
              activeTool === 'delete'
                ? 'bg-red-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{activeTool === 'delete' ? 'Done Deleting' : 'Delete'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {canFinishShape && onFinishShape && (
            <button
              type="button"
              onClick={onFinishShape}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap"
            >
              <span>Finish Shape</span>
            </button>
          )}
          {activeTool !== 'none' && (
            <button
              type="button"
              onClick={() => onSelectTool('none')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 whitespace-nowrap"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Cancel Tool</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClearAll}
            disabled={featureCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Temporary Drawings</span>
          </button>
        </div>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed">
        {TOOL_HINTS[activeTool]}
      </p>
    </section>
  );
}
