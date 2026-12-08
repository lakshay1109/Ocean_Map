import { CONFIG } from '../data/config.js';
import demoGeoJsonText from '../data/demoDetections.geojson?raw';

const demoCollection = JSON.parse(demoGeoJsonText);

export async function loadObservationCollection({ signal, mode = CONFIG.dataMode } = {}) {
  if (mode === 'demo') return { collection: demoCollection, mode: 'demo' };
  if (!CONFIG.detectionGeoJsonUrl) return { collection: { type: 'FeatureCollection', features: [] }, mode: 'empty' };
  const response = await fetch(CONFIG.detectionGeoJsonUrl, { signal, headers: { Accept: 'application/geo+json, application/json' } });
  if (!response.ok) throw new Error(`Observation feed returned HTTP ${response.status}.`);
  return { collection: await response.json(), mode: 'live' };
}

export async function fetchGeoJson(url, signal, label = 'GeoJSON service') {
  if (!url) throw new Error(`${label} is not configured.`);
  const response = await fetch(url, { signal, headers: { Accept: 'application/geo+json, application/json' } });
  if (!response.ok) throw new Error(`${label} returned HTTP ${response.status}.`);
  return response.json();
}
