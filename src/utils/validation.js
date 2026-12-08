export function validateDateRange(from, to) {
  if (!from || !to) return { valid: false, message: 'Choose both start and end dates.' };
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T23:59:59Z`);
  if (Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf()) || start.toISOString().slice(0, 10) !== from || end.toISOString().slice(0, 10) !== to) return { valid: false, message: 'Enter valid calendar dates.' };
  if (start > end) return { valid: false, message: 'Start date must be on or before the end date.' };
  if ((end - start) / 86400000 > 366) return { valid: false, message: 'Choose a window of 366 days or less.' };
  return { valid: true, start, end };
}
export const validateRange = validateDateRange;

function safeEvidenceUrl(value) { try { return ['https:', 'http:'].includes(new URL(value).protocol); } catch { return false; } }

const GEOMETRY_TYPES = new Set(['Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon']);
function validCoordinates(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length === 0) return false;
  if (typeof coordinates[0] === 'number') {
    return coordinates.length >= 2 && coordinates.slice(0, 2).every(Number.isFinite)
      && coordinates[0] >= -180 && coordinates[0] <= 180
      && coordinates[1] >= -90 && coordinates[1] <= 90;
  }
  return coordinates.every(validCoordinates);
}

export function validateFeatureCollection(input) {
  if (!input || input.type !== 'FeatureCollection' || !Array.isArray(input.features)) throw new Error('Expected a GeoJSON FeatureCollection.');
  const warnings = []; const seen = new Set(); const features = [];
  for (const [index, raw] of input.features.entries()) {
    if (!raw || raw.type !== 'Feature' || !raw.geometry || !GEOMETRY_TYPES.has(raw.geometry.type) || !validCoordinates(raw.geometry.coordinates)) {
      warnings.push(`Feature ${index + 1} skipped: invalid GeoJSON geometry or coordinates.`); continue;
    }
    const properties = raw.properties && typeof raw.properties === 'object' && !Array.isArray(raw.properties) ? { ...raw.properties } : {};
    const idValue = raw.id ?? properties.id;
    const hasSourceId = idValue !== undefined && idValue !== null && String(idValue).trim() !== '';
    const id = hasSourceId ? String(idValue).trim() : `UNIDENTIFIED-${index + 1}`;
    if (!hasSourceId) warnings.push(`Feature ${index + 1} has no source identifier; assigned ${id}.`);
    const timestamp = properties.acquisition_date || properties.observation_time || '';
    const key = hasSourceId ? `id:${id.toLocaleLowerCase()}` : `geometry:${raw.geometry.type}:${JSON.stringify(raw.geometry.coordinates)}:${timestamp}`;
    if (seen.has(key)) { warnings.push(`Duplicate feature ${id} skipped.`); continue; }
    seen.add(key); properties.id = id;
    if (!properties.classification) properties.classification = 'unverified_observation';
    if (!properties.review_status) properties.review_status = 'unverified';
    if (properties.confidence === undefined || properties.confidence === '') properties.confidence = null;
    if (!properties.source) properties.source = 'Source not stated in feature metadata';
    if (/confirmed.*(oil|pollut|spill)|(oil|pollut|spill).*confirmed/i.test(properties.classification) && !(properties.verification_authority && safeEvidenceUrl(properties.evidence_url))) {
      properties.classification = 'reviewed_observation';
      warnings.push(`Feature ${id} downgraded: confirmed pollution requires a verification authority and HTTP(S) evidence URL.`);
    }
    const timeField = properties.acquisition_date ? 'acquisition_date' : properties.observation_time ? 'observation_time' : null;
    if (timeField && !Number.isFinite(Date.parse(properties[timeField]))) {
      warnings.push(`Feature ${id} has an invalid observation date; date omitted.`); properties[timeField] = null;
    }
    features.push({ ...raw, id, properties });
  }
  return { type: 'FeatureCollection', features, warnings };
}

export function makeEmptyExport({ from, to, bounds, recordType = 'none' }) {
  return {
    type: 'FeatureCollection', name: 'BlueWatch observation export',
    metadata: {
      generated: new Date().toISOString(), record_type: recordType,
      observation_window: { from: from || null, to: to || null }, map_bounds: bounds,
      detection_status: recordType === 'none' ? 'No observation feed was loaded. Empty collection does not mean no slicks were present.' : 'Potential observation records only; review source metadata and uncertainty.',
      warning: 'Satellite-derived slick signatures are not definitive proof of petroleum pollution. Additional investigation and validation are required.',
    }, features: [],
  };
}
