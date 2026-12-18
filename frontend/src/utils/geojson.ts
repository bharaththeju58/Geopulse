import type { GeoJsonGeometry } from '../types';

export const COIMBATORE_CENTER: [number, number] = [11.0168, 76.9558];
export const COIMBATORE_DEFAULT_ZOOM = 12;

// Rough Coimbatore metropolitan study extent for client-side sanity checks (not authoritative validation)
export const COIMBATORE_BOUNDS = {
  minLng: 76.75,
  maxLng: 77.18,
  minLat: 10.85,
  maxLat: 11.18,
};

const EARTH_RADIUS_M = 6371008.8;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Validates that a coordinate pair follows GeoJSON [longitude, latitude] ordering
 * and falls within valid WGS84 geographic bounds.
 */
export function isValidLngLat(coord: unknown): coord is [number, number] {
  if (!Array.isArray(coord) || coord.length < 2) {
    return false;
  }
  const [lng, lat] = coord;
  if (typeof lng !== 'number' || typeof lat !== 'number') {
    return false;
  }
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    return false;
  }
  return lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
}

/**
 * Checks whether a [lng, lat] coordinate falls near the Coimbatore reference extent.
 */
export function isWithinCoimbatoreExtent(coord: [number, number]): boolean {
  const [lng, lat] = coord;
  return (
    lng >= COIMBATORE_BOUNDS.minLng &&
    lng <= COIMBATORE_BOUNDS.maxLng &&
    lat >= COIMBATORE_BOUNDS.minLat &&
    lat <= COIMBATORE_BOUNDS.maxLat
  );
}

/**
 * Haversine distance in metres between two [lng, lat] points.
 */
export function haversineDistanceM(a: [number, number], b: [number, number]): number {
  const [lng1, lat1] = a;
  const [lng2, lat2] = b;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const rLat1 = toRadians(lat1);
  const rLat2 = toRadians(lat2);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(rLat1) * Math.cos(rLat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Computes approximate geodesic route length in kilometres for temporary frontend preview.
 * Authoritative length calculations are performed on the backend in EPSG:32643.
 */
export function calculatePolylineLengthKm(coordinates: [number, number][]): number {
  if (coordinates.length < 2) {
    return 0;
  }
  let totalM = 0;
  for (let i = 1; i < coordinates.length; i += 1) {
    totalM += haversineDistanceM(coordinates[i - 1], coordinates[i]);
  }
  return totalM / 1000;
}

/**
 * Computes approximate spherical polygon ring area in square metres for temporary frontend preview.
 * Authoritative area calculations are performed on the backend using PostGIS ST_Area.
 */
export function calculatePolygonAreaSqm(rings: [number, number][][]): number {
  if (!rings.length || rings[0].length < 4) {
    return 0;
  }

  const ringArea = (ring: [number, number][]): number => {
    let area = 0;
    for (let i = 0; i < ring.length - 1; i += 1) {
      const [lng1, lat1] = ring[i];
      const [lng2, lat2] = ring[i + 1];
      area += toRadians(lng2 - lng1) * (2 + Math.sin(toRadians(lat1)) + Math.sin(toRadians(lat2)));
    }
    return Math.abs((area * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
  };

  let total = ringArea(rings[0]);
  for (let i = 1; i < rings.length; i += 1) {
    total = Math.max(0, total - ringArea(rings[i]));
  }
  return total;
}

export function countGeometryVertices(geometry: GeoJsonGeometry): number {
  if (geometry.type === 'Point') {
    return 1;
  }
  if (geometry.type === 'LineString') {
    return geometry.coordinates.length;
  }
  const outer = geometry.coordinates[0] ?? [];
  return outer.length > 1 ? outer.length - 1 : outer.length;
}

export function formatAreaPreview(areaSqm: number): string {
  if (areaSqm >= 1_000_000) {
    return `${(areaSqm / 1_000_000).toFixed(2)} km²`;
  }
  if (areaSqm >= 10_000) {
    return `${(areaSqm / 10_000).toFixed(2)} ha`;
  }
  return `${Math.round(areaSqm).toLocaleString()} m²`;
}

export function formatLengthPreview(lengthKm: number): string {
  if (lengthKm < 1) {
    return `${Math.round(lengthKm * 1000).toLocaleString()} m`;
  }
  return `${lengthKm.toFixed(2)} km`;
}
