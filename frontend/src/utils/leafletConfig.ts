import L from 'leaflet';

/**
 * Ensures Leaflet global L is exposed for leaflet-draw compatibility in Vite ESM bundles,
 * and fixes leaflet-draw's strict-mode `type` global check when rendering area tooltips.
 */
export function ensureLeafletDrawCompatibility(): void {
  const globalObj = window as unknown as { L?: typeof L; type?: boolean };
  if (!globalObj.L) {
    globalObj.L = L;
  }
  if (typeof globalObj.type === 'undefined') {
    globalObj.type = true;
  }
}

export function createStationDivIcon(labelIndex: number): L.DivIcon {
  return L.divIcon({
    className: 'geopulse-station-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#2563eb;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);color:#ffffff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;">S${labelIndex}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}
