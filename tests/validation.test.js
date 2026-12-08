import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEmptyExport, validateDateRange, validateFeatureCollection } from '../src/utils/validation.js';

test('accepts valid ordered date windows', () => assert.equal(validateDateRange('2026-01-01', '2026-01-02').valid, true));
test('rejects reversed date windows', () => assert.equal(validateDateRange('2026-01-03', '2026-01-02').valid, false));
test('rejects invalid calendar dates and long windows', () => {
  assert.equal(validateDateRange('2026-02-31', '2026-03-01').valid, false);
  assert.equal(validateDateRange('2024-01-01', '2025-01-03').valid, false);
});
test('validates coordinates, defaults missing metadata, and removes duplicate IDs', () => {
  const result = validateFeatureCollection({ type: 'FeatureCollection', features: [
    { type: 'Feature', id: 'x', geometry: { type: 'Point', coordinates: [20, 30] }, properties: {} },
    { type: 'Feature', id: 'x', geometry: { type: 'Point', coordinates: [21, 31] }, properties: {} },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [300, 0] }, properties: {} },
  ] });
  assert.equal(result.features.length, 1);
  assert.equal(result.features[0].properties.confidence, null);
  assert.ok(result.warnings.length >= 2);
});
test('drops duplicate unidentified geometries and timestamps', () => {
  const feature = { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [1, 2] } };
  const result = validateFeatureCollection({ type: 'FeatureCollection', features: [feature, feature] });
  assert.equal(result.features.length, 1);
  assert.ok(result.warnings.some((warning) => warning.includes('Duplicate feature')));
});
test('does not accept unsupported confirmed pollution without cited authority', () => {
  const result = validateFeatureCollection({ type: 'FeatureCollection', features: [{ type: 'Feature', id: 'spill', properties: { classification: 'confirmed_oil_pollution' }, geometry: { type: 'Point', coordinates: [0, 0] } }] });
  assert.equal(result.features[0].properties.classification, 'reviewed_observation');
  assert.ok(result.warnings.some((warning) => warning.includes('verification authority')));
});
test('rejects non-FeatureCollection input', () => assert.throws(() => validateFeatureCollection({ type: 'Point' }), /FeatureCollection/));
test('empty export explicitly says absence of detections is unknown', () => {
  const result = makeEmptyExport({ from: '2026-01-01', to: '2026-01-02', bounds: '0,0,1,1' });
  assert.equal(result.features.length, 0);
  assert.match(result.metadata.detection_status, /does not mean no slicks were present/);
});
