import { CONFIG } from './data/config.js';
import { loadObservationCollection } from './services/DetectionService.js';
import { createBaseLayers, createMapTilerLayer, createNasaLayer, createWmsLayer, createGeoJsonLayer } from './services/MapLayers.js';
import { makeEmptyExport, validateDateRange, validateFeatureCollection } from './utils/validation.js';

const L = window.L;
if (!L) throw new Error('Leaflet did not load. Check the Leaflet CDN connection and reload.');

const $ = (id) => document.getElementById(id);
const map = L.map('map', { minZoom: 2, maxZoom: 12, worldCopyJump: true }).setView([10, -25], 2);
L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);
const baseLayers = createBaseLayers(L);
let activeBase = baseLayers.osm.addTo(map);
const nasaLayer = createNasaLayer(L).addTo(map);
const sarLayer = createWmsLayer(L, CONFIG.sentinelWmsProxy, 'sentinel-1', '<a href="https://dataspace.copernicus.eu/" target="_blank" rel="noreferrer">Copernicus Sentinel-1 via configured proxy</a>');
const contextWms = {
  currents: createWmsLayer(L, CONFIG.currentsWmsProxy, 'currents', 'Copernicus Marine · configured currents service'),
  sst: createWmsLayer(L, CONFIG.sstWmsProxy, 'sea_surface_temperature', 'Configured sea-surface temperature service'),
  wind: createWmsLayer(L, CONFIG.windWmsProxy, 'wind', 'Configured wind service'),
};
function reportTileErrors(layer, label) {
  if (!layer) return;
  let reported = false;
  layer.on('tileerror', () => {
    if (reported) return;
    reported = true;
    $('layer-message').textContent = `${label} tiles could not be loaded. Check provider availability, URL, and usage terms.`;
    toast(`${label} map service is unavailable.`, 5000);
  });
  layer.on('tileload', () => { reported = false; });
}
reportTileErrors(baseLayers.osm, 'OpenStreetMap');
reportTileErrors(nasaLayer, 'NASA GIBS');
reportTileErrors(sarLayer, 'Sentinel-1');
Object.entries(contextWms).forEach(([name, layer]) => reportTileErrors(layer, name));

const oceanViews = {
  global: [[10, -25], 2], pacific: [[4, -155], 3], atlantic: [[8, -35], 3],
  indian: [[-15, 75], 3], arctic: [[75, 0], 3], southern: [[-65, 0], 3],
};
let mapTilerLayer = null;
let detectionLayer = null;
let footprintLayer = null;
let mpaLayer = null;
let coastlineLayer = null;
let shippingLayer = null;
let toastTimer;
let activeMode = CONFIG.dataMode;
let loadedRecords = { type: 'FeatureCollection', features: [] };
let latestUpdate = null;
let feedErrorMessage = '';
let requestController;

const now = new Date();
const isoDate = (date) => date.toISOString().slice(0, 10);
$('date-to').value = isoDate(now);
const weekAgo = new Date(now); weekAgo.setUTCDate(weekAgo.getUTCDate() - 7);
$('date-from').value = isoDate(weekAgo);
validateDates(false);
$('clock').textContent = new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' }).format(now) + ' UTC';
$('data-mode').value = activeMode;

function toast(message, duration = 4300) {
  const node = $('toast'); node.textContent = message; node.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('visible'), duration);
}
function setLoading(active, message = 'Loading map layers…') {
  $('map-loading').classList.toggle('hidden', !active);
  if (active) $('map-loading').lastChild.textContent = message;
}
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function validateDates(showError = true) {
  const result = validateDateRange($('date-from').value, $('date-to').value);
  $('date-from').setCustomValidity(result.valid ? '' : result.message);
  $('date-to').setCustomValidity(result.valid ? '' : result.message);
  if (!result.valid && showError) $('date-from').reportValidity();
  if (result.valid) {
    const interval = `${$('date-from').value}/${$('date-to').value}`;
    sarLayer?.setParams({ time: interval });
    Object.values(contextWms).forEach((layer) => layer?.setParams({ time: interval }));
  }
  return result;
}
function dateFiltered(collection) {
  const { start, end } = validateDates(false);
  if (!start) return [];
  return collection.features.filter((feature) => {
    const category = $('classification-filter').value;
    if (category !== 'all' && feature.properties.classification !== category) return false;
    const stamp = feature.properties.acquisition_date || feature.properties.observation_time;
    if (!stamp) return activeMode === 'demo';
    const time = Date.parse(stamp);
    return Number.isFinite(time) && time >= start.valueOf() && time <= end.valueOf();
  });
}
function markerColor(feature) {
  const type = String(feature.properties?.classification || '').toLowerCase();
  if (type.includes('natural')) return '#75c78c';
  if (type.includes('confirmed')) return '#e86a64';
  if (type.includes('inconclusive')) return '#a58bd6';
  return '#ffb45c';
}
function observationPopup(feature) {
  const p = feature.properties || {};
  const coordinates = feature.geometry.type === 'Point' ? `${feature.geometry.coordinates[1].toFixed(4)}, ${feature.geometry.coordinates[0].toFixed(4)}` : 'Footprint geometry';
  return `<strong>${escapeHTML(p.label || p.id)}</strong><br>ID: ${escapeHTML(p.id)}<br>Coordinates: ${coordinates}<br>Acquired: ${escapeHTML(p.acquisition_date || 'Not supplied')}<br>Satellite: ${escapeHTML(p.satellite || 'Not supplied')}<br>Classification: ${escapeHTML(p.classification)}<br>Review: ${escapeHTML(p.review_status)}<br>Confidence: ${p.confidence == null ? 'Not supplied' : escapeHTML(p.confidence)}${p.record_type === 'synthetic_demo' ? '<br><b>⚠ SYNTHETIC DEMONSTRATION FIXTURE — NOT AN OBSERVATION</b>' : ''}`;
}
function showObservation(feature) {
  const p = feature.properties || {};
  $('selection-empty').classList.add('hidden');
  const detail = $('observation-detail'); detail.classList.remove('hidden');
  const rows = [
    ['Identifier', p.id], ['Coordinates', feature.geometry.type === 'Point' ? `${feature.geometry.coordinates[1].toFixed(5)}, ${feature.geometry.coordinates[0].toFixed(5)}` : feature.geometry.type],
    ['Acquisition', p.acquisition_date || 'Not supplied'], ['Satellite', p.satellite || 'Not supplied'],
    ['Classification', p.classification || 'Unverified observation'], ['Review status', p.review_status || 'Unverified'], ['Verification authority', p.verification_authority || 'Not supplied'],
    ['Confidence', p.confidence == null ? 'Not provided by source' : p.confidence], ['Source', p.source || 'Not supplied'],
    ['Investigation notes', p.notes || 'No notes supplied.'],
  ];
  detail.innerHTML = rows.map(([key, value]) => `<div class="detail-row"><span>${escapeHTML(key)}</span><b>${escapeHTML(value)}</b></div>`).join('')
    + (p.evidence_url && safeHttpUrl(p.evidence_url) ? `<a class="evidence-link" target="_blank" rel="noreferrer" href="${escapeHTML(p.evidence_url)}">Open evidence source ↗</a>` : '<span class="field-hint">Evidence URL not supplied.</span>')
    + (p.record_type === 'synthetic_demo' ? '<div class="integrity-note">Synthetic fixture. It has no acquisition, image evidence, or scientific confidence.</div>' : '');
  $('selected-status').textContent = p.review_status || 'UNVERIFIED';
}
function safeHttpUrl(value) { try { return ['https:', 'http:'].includes(new URL(value).protocol); } catch { return false; } }
function renderObservations() {
  detectionLayer?.remove();
  $('monitor-status').textContent = activeMode === 'demo' ? 'SYNTHETIC DEMO' : feedErrorMessage ? 'SOURCE FEED | ERROR' : CONFIG.detectionGeoJsonUrl ? (latestUpdate ? 'SOURCE FEED | CONNECTED' : 'SOURCE FEED | LOADING') : 'PROTOTYPE | NO LIVE FEED';
  $('monitor-status').parentElement.classList.toggle('no-feed', !CONFIG.detectionGeoJsonUrl && activeMode !== 'demo');
  const collection = { type: 'FeatureCollection', features: dateFiltered(loadedRecords) };
  if (collection.features.length && $('layer-detections').checked) {
    detectionLayer = L.geoJSON(collection, {
      pointToLayer: (feature, latlng) => L.circleMarker(latlng, { radius: 7, color: markerColor(feature), fillColor: markerColor(feature), fillOpacity: .72, weight: 2 }),
      style: (feature) => ({ color: markerColor(feature), weight: 2, fillOpacity: .16 }),
      onEachFeature: (feature, layer) => layer.bindPopup(observationPopup(feature)).on('click', () => showObservation(feature)),
    }).addTo(map);
  } else detectionLayer = null;

  const list = $('observation-list'); list.replaceChildren();
  collection.features.forEach((feature) => {
    const button = document.createElement('button'); button.className = 'observation-card';
    const p = feature.properties;
    button.innerHTML = `<b>${escapeHTML(p.id)}</b><span>${escapeHTML(p.classification)}${p.record_type === 'synthetic_demo' ? ' · SYNTHETIC' : ''}</span>`;
    button.addEventListener('click', () => { showObservation(feature); if (feature.geometry.type === 'Point') map.setView([feature.geometry.coordinates[1], feature.geometry.coordinates[0]], 6); });
    list.append(button);
  });
  const synthetic = activeMode === 'demo';
  $('stat-line').textContent = synthetic ? `Synthetic demo fixtures loaded: ${collection.features.length}. Not live statistics.` : `${collection.features.length} source records in selected date window.`;
  $('dataset-status').textContent = synthetic ? 'SYNTHETIC DEMO MODE · all records are invented training fixtures.' : CONFIG.detectionGeoJsonUrl ? `Live proxy feed · last loaded ${latestUpdate ? latestUpdate.toLocaleTimeString() : 'loading'}.` : 'No observation feed connected. No detections shown.';
  $('dataset-status').classList.toggle('synthetic', synthetic);
  $('empty-state').classList.toggle('hidden', synthetic || collection.features.length > 0);
  $('feed-state').textContent = synthetic ? 'SYNTHETIC DEMO' : feedErrorMessage ? 'FEED ERROR' : CONFIG.detectionGeoJsonUrl ? 'FEED CONNECTED' : 'UNCONFIGURED';
}

async function loadObservations(mode = activeMode) {
  requestController?.abort(); requestController = new AbortController(); setLoading(true, 'Loading observation records…');
  try {
    const { collection, mode: actualMode } = await loadObservationCollection({ signal: requestController.signal, mode });
    const validated = validateFeatureCollection(collection);
    if (validated.warnings.length) console.warn('[BlueWatch GeoJSON validation]', validated.warnings);
    activeMode = actualMode === 'empty' ? 'live' : actualMode;
    $('data-mode').value = activeMode;
    loadedRecords = validated;
    latestUpdate = new Date();
    feedErrorMessage = '';
    renderObservations();
    if (validated.warnings.length) toast(`${validated.warnings.length} invalid or duplicate feed feature(s) skipped. See console for details.`);
  } catch (error) {
    if (error.name !== 'AbortError') {
      console.error('[BlueWatch observation feed]', error);
      $('monitor-status').textContent = 'SOURCE FEED | ERROR';
      feedErrorMessage = `Feed unavailable: ${error.message}`;
      toast(`Observation data could not be loaded: ${error.message}`);
      loadedRecords = { type: 'FeatureCollection', features: [] };
      renderObservations();
    }
  } finally { setLoading(false); }
}

function bindConfiguredGeoJson(toggleId, url, label, style, assignLayer, sourceLabelId) {
  const toggle = $(toggleId);
  if (url && sourceLabelId) $(sourceLabelId).textContent = 'Configured source proxy';
  toggle.addEventListener('change', async () => {
    if (!toggle.checked) { assignLayer()?.remove(); return; }
    if (!url) { toggle.checked = false; toast(`${label} layer is unavailable: configure its documented proxy URL.`); return; }
    setLoading(true, `Loading ${label}…`);
    try {
      const layer = await createGeoJsonLayer(L, url, label, style, showObservation);
      assignLayer(layer);
      layer.addTo(map);
      $(sourceLabelId || 'layer-message').textContent = `${layer.getLayers().length} ${label} features loaded.`;
    } catch (error) {
      toggle.checked = false; console.error(`[BlueWatch ${label}]`, error); toast(`${label}: ${error.message}`);
    } finally { setLoading(false); }
  });
}
function setLayer(getter, setter, layer) { getter()?.remove(); setter(layer); }

$('data-mode').addEventListener('change', (event) => loadObservations(event.target.value));
$('classification-filter').addEventListener('change', () => renderObservations());
$('date-from').addEventListener('change', () => { if (validateDates().valid) { renderObservations(); toast('Observation date window updated. Context imagery uses its own latest published date.'); } });
$('date-to').addEventListener('change', () => { if (validateDates().valid) { renderObservations(); toast('Observation date window updated. Context imagery uses its own latest published date.'); } });
$('reset-filters').addEventListener('click', () => { $('date-from').value = isoDate(weekAgo); $('date-to').value = isoDate(now); if (validateDates().valid) renderObservations(); });
$('layer-detections').addEventListener('change', () => renderObservations());
$('layer-nasa').addEventListener('change', (event) => event.target.checked ? nasaLayer.addTo(map) : nasaLayer.remove());
$('layer-sar').addEventListener('change', (event) => {
  if (!event.target.checked) { sarLayer?.remove(); return; }
  if (!sarLayer) { event.target.checked = false; toast('Sentinel-1 is not connected. Configure a secure WMS proxy.'); return; }
  event.target.checked ? sarLayer.addTo(map) : sarLayer.remove();
});
$('layer-currents').addEventListener('change', (event) => toggleWms(event, 'currents', 'Ocean currents'));
$('layer-sst').addEventListener('change', (event) => toggleWms(event, 'sst', 'Sea surface temperature'));
$('layer-wind').addEventListener('change', (event) => toggleWms(event, 'wind', 'Wind conditions'));
function toggleWms(event, key, label) {
  const layer = contextWms[key];
  if (!event.target.checked) { layer?.remove(); return; }
  if (!layer) { event.target.checked = false; toast(`${label} unavailable: configure its documented service proxy.`); return; }
  layer.addTo(map);
}

bindConfiguredGeoJson('layer-footprints', CONFIG.sentinelFootprintsUrl, 'Sentinel-1 observation footprints', { color: '#5cd9e8', weight: 1, fillColor: '#5cd9e8', fillOpacity: .08 }, (value) => setLayer(() => footprintLayer, (layer) => { footprintLayer = layer; }, value), 'footprint-source-label');
bindConfiguredGeoJson('layer-mpa', CONFIG.mpaGeoJsonProxy, 'marine protected area', { color: '#55d8c5', weight: 1, fillColor: '#55d8c5', fillOpacity: .13 }, (value) => setLayer(() => mpaLayer, (layer) => { mpaLayer = layer; }, value), 'mpa-source-label');
bindConfiguredGeoJson('layer-coast', CONFIG.coastlinesGeoJsonUrl, 'coastline', { color: '#7d9da7', weight: 1.4, fillOpacity: 0 }, (value) => setLayer(() => coastlineLayer, (layer) => { coastlineLayer = layer; }, value), 'coast-source-label');
bindConfiguredGeoJson('layer-shipping', CONFIG.shippingGeoJsonUrl, 'shipping context', { color: '#e0ae62', weight: 1.5, fillOpacity: 0 }, (value) => setLayer(() => shippingLayer, (layer) => { shippingLayer = layer; }, value), 'shipping-source-label');

$('base-select').addEventListener('change', async (event) => {
  if (event.target.value === 'osm') { activeBase.remove(); activeBase = baseLayers.osm.addTo(map); return; }
  try {
    setLoading(true, 'Connecting MapTiler…');
    mapTilerLayer ||= await createMapTilerLayer(L);
    reportTileErrors(mapTilerLayer, 'MapTiler');
    activeBase.remove(); activeBase = mapTilerLayer.addTo(map);
  } catch (error) { event.target.value = 'osm'; toast(`${error.message} OpenStreetMap remains active.`); }
  finally { setLoading(false); }
});
if (CONFIG.mapTilerKey) { const option = $('base-select').querySelector('[value="maptiler"]'); option.disabled = false; option.textContent = 'MapTiler satellite'; }
$('ocean-select').addEventListener('change', (event) => { const view = oceanViews[event.target.value] || oceanViews.global; map.setView(view[0], view[1]); });
$('zoom-world').addEventListener('click', () => { $('ocean-select').value = 'global'; map.setView(...oceanViews.global); });
$('geo-search-button').addEventListener('click', () => {
  const value = $('geo-search').value.trim();
  const match = value.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!match) { toast('Enter latitude, longitude (for example 12.5, -45).'); return; }
  const lat = Number(match[1]); const lon = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) { toast('Coordinates must be within latitude ±90° and longitude ±180°.'); return; }
  map.setView([lat, lon], 6);
});
$('geo-search').addEventListener('keydown', (event) => { if (event.key === 'Enter') $('geo-search-button').click(); });
$('locate').addEventListener('click', () => {
  if (!navigator.geolocation) { toast('Location is not available in this browser.'); return; }
  navigator.geolocation.getCurrentPosition(({ coords }) => map.setView([coords.latitude, coords.longitude], 6), () => toast('Could not access your location. Check browser permission.'), { timeout: 8000 });
});
$('layer-reset').addEventListener('click', () => {
  document.querySelectorAll('.layers-section input[type=checkbox]').forEach((toggle) => { toggle.checked = false; toggle.dispatchEvent(new Event('change')); });
  $('layer-nasa').checked = true; nasaLayer.addTo(map);
});
$('export-button').addEventListener('click', () => {
  const range = validateDates(); if (!range.valid) return;
  const features = dateFiltered(loadedRecords).filter((feature) => {
    try { return map.getBounds().intersects(L.geoJSON(feature).getBounds()); } catch { return false; }
  });
  const payload = makeEmptyExport({ from: $('date-from').value, to: $('date-to').value, bounds: map.getBounds().toBBoxString(), recordType: activeMode === 'demo' ? 'synthetic_demo' : features.length ? 'source_observation' : 'none' });
  payload.features = features;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/geo+json' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `bluewatch-${$('date-from').value}-to-${$('date-to').value}.geojson` });
  link.click(); URL.revokeObjectURL(link.href);
  toast(`${features.length} feature(s) exported${activeMode === 'demo' ? ' · synthetic demo' : ''}.`);
});
$('sources-toggle').addEventListener('click', () => {
  const list = $('source-list'); const expanded = list.classList.toggle('expanded'); $('sources-toggle').textContent = expanded ? 'Details −' : 'Details +';
});
const dialog = $('about-dialog');
$('help-button').addEventListener('click', () => dialog.showModal());
$('close-dialog').addEventListener('click', () => dialog.close());
$('dialog-done').addEventListener('click', () => dialog.close());

if (CONFIG.sentinelWmsProxy) $('sar-source-label').textContent = 'Configured WMS proxy';
if (CONFIG.sentinelFootprintsUrl) $('footprint-source-label').textContent = 'Configured catalog feed';
if (CONFIG.mpaGeoJsonProxy) $('mpa-source-label').textContent = 'Configured Protected Planet proxy';
if (CONFIG.coastlinesGeoJsonUrl) $('coast-source-label').textContent = 'Configured GeoJSON source';
if (CONFIG.shippingGeoJsonUrl) $('shipping-source-label').textContent = 'Configured licensed source';
if (CONFIG.currentsWmsProxy) $('current-source-label').textContent = 'Configured Copernicus Marine proxy';
if (CONFIG.sstWmsProxy) $('sst-source-label').textContent = 'Configured WMS proxy';
if (CONFIG.windWmsProxy) $('wind-source-label').textContent = 'Configured WMS proxy';
loadObservations(activeMode);

window.addEventListener('unhandledrejection', (event) => { console.error('[BlueWatch unhandled rejection]', event.reason); toast('A data service request failed. Check service availability and proxy configuration.'); });
