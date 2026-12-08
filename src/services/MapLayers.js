import { CONFIG } from '../data/config.js';
import { fetchGeoJson } from './DetectionService.js';
import { validateFeatureCollection } from '../utils/validation.js';

export function createBaseLayers(L) {
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
  });
  return { osm, maptiler: null };
}

export async function createMapTilerLayer(L) {
  if (!CONFIG.mapTilerKey) throw new Error('MapTiler key is not configured. Using OpenStreetMap.');
  const url = new URL('https://api.maptiler.com/maps/satellite-v4/256/tiles.json');
  url.searchParams.set('key', CONFIG.mapTilerKey);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`MapTiler TileJSON returned HTTP ${response.status}.`);
  const tileJson = await response.json();
  const template = tileJson.tiles?.[0];
  if (!template) throw new Error('MapTiler TileJSON did not provide a tile template.');
  return L.tileLayer(template, { minZoom: tileJson.minzoom ?? 0, maxZoom: tileJson.maxzoom ?? 20, attribution: tileJson.attribution || 'MapTiler' });
}

export function createNasaLayer(L) {
  const date = new Date(); date.setUTCDate(date.getUTCDate() - 2);
  const stamp = date.toISOString().slice(0, 10);
  const url = `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${stamp}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
  return L.tileLayer(url, {
    minZoom: 1, maxZoom: 9, opacity: 0.84,
    attribution: '<a href="https://www.earthdata.nasa.gov/" target="_blank" rel="noreferrer">NASA GIBS</a> / VIIRS SNPP Corrected Reflectance True Color',
  });
}

export function createWmsLayer(L, url, layerName, attribution) {
  if (!url) return null;
  return L.tileLayer.wms(url, { layers: layerName, format: 'image/png', transparent: true, version: '1.3.0', attribution });
}

export async function createGeoJsonLayer(L, url, label, style, onSelect, signal) {
  const raw = await fetchGeoJson(url, signal, label);
  const data = validateFeatureCollection(raw);
  if (data.warnings.length) console.warn(`[BlueWatch ${label} validation]`, data.warnings);
  return L.geoJSON(data, {
    style, pointToLayer: (_, latlng) => L.circleMarker(latlng, { radius: 5, color: '#61d4c2', fillColor: '#2ba98e', fillOpacity: .45, weight: 1.2 }),
    onEachFeature: (feature, layer) => layer.on('click', () => onSelect?.(feature)),
  });
}

export { CONFIG };
