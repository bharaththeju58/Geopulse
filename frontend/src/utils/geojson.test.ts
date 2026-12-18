import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePolygonAreaSqm,
  calculatePolylineLengthKm,
  countGeometryVertices,
  formatAreaPreview,
  formatLengthPreview,
  isValidLngLat,
  isWithinCoimbatoreExtent,
} from './geojson';

test('isValidLngLat validates GeoJSON [lng, lat] ranges', () => {
  assert.equal(isValidLngLat([76.9558, 11.0168]), true);
  assert.equal(isValidLngLat([181, 11]), false);
  assert.equal(isValidLngLat([76.95, 95]), false);
  assert.equal(isValidLngLat(['76.95', 11.01]), false);
});

test('isWithinCoimbatoreExtent identifies study area coordinates', () => {
  assert.equal(isWithinCoimbatoreExtent([76.9558, 11.0168]), true);
  assert.equal(isWithinCoimbatoreExtent([80.2707, 13.0827]), false); // Chennai
});

test('calculatePolylineLengthKm computes plausible distance between two points', () => {
  const lengthKm = calculatePolylineLengthKm([
    [76.95, 11.0],
    [76.95, 11.01],
  ]);
  assert.ok(lengthKm > 1.0 && lengthKm < 1.25);
});

test('calculatePolygonAreaSqm computes positive geodesic area for closed polygon ring', () => {
  const areaSqm = calculatePolygonAreaSqm([
    [
      [76.95, 11.0],
      [76.96, 11.0],
      [76.96, 11.01],
      [76.95, 11.01],
      [76.95, 11.0],
    ],
  ]);
  assert.ok(areaSqm > 1_100_000 && areaSqm < 1_300_000);
});

test('countGeometryVertices counts distinct vertices for each GeoJSON geometry type', () => {
  assert.equal(countGeometryVertices({ type: 'Point', coordinates: [76.95, 11.01] }), 1);
  assert.equal(
    countGeometryVertices({
      type: 'LineString',
      coordinates: [
        [76.95, 11.01],
        [76.96, 11.02],
      ],
    }),
    2,
  );
  assert.equal(
    countGeometryVertices({
      type: 'Polygon',
      coordinates: [
        [
          [76.95, 11.01],
          [76.96, 11.01],
          [76.96, 11.02],
          [76.95, 11.01],
        ],
      ],
    }),
    3,
  );
});

test('formatters display human-readable units', () => {
  assert.equal(formatAreaPreview(500), '500 m²');
  assert.equal(formatAreaPreview(25000), '2.50 ha');
  assert.equal(formatLengthPreview(0.65), '650 m');
  assert.equal(formatLengthPreview(2.456), '2.46 km');
});
