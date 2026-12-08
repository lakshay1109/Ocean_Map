import { CONFIG } from '../data/config.js';
const demoCollectionUrl = new URL('../data/demoDetections.geojson', import.meta.url);

export async function loadObservationCollection({ signal, mode = CONFIG.dataMode } = {}) {
  if (mode === 'demo') {
    const response = await fetch(demoCollectionUrl, { signal, headers: { Accept: 'application/geo+json, application/json' } });
    if (!response.ok) throw new Error(`Synthetic demo fixture returned HTTP ${response.status}.`);
    return { collection: await response.json(), mode: 'demo' };
  }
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
