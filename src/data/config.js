export const CONFIG = Object.freeze({
  dataMode: import.meta.env.VITE_DATA_MODE === 'demo' ? 'demo' : 'live',
  mapTilerKey: import.meta.env.VITE_MAPTILER_KEY?.trim() || '',
  detectionGeoJsonUrl: import.meta.env.VITE_DETECTION_GEOJSON_URL?.trim() || '',
  sentinelWmsProxy: import.meta.env.VITE_SENTINEL1_WMS_PROXY?.trim() || '',
  sentinelFootprintsUrl: import.meta.env.VITE_SENTINEL1_FOOTPRINTS_URL?.trim() || '',
  mpaGeoJsonProxy: import.meta.env.VITE_MPA_GEOJSON_PROXY?.trim() || '',
  coastlinesGeoJsonUrl: import.meta.env.VITE_COASTLINE_GEOJSON_PROXY?.trim() || '',
  shippingGeoJsonUrl: import.meta.env.VITE_SHIPPING_GEOJSON_PROXY?.trim() || '',
  currentsWmsProxy: import.meta.env.VITE_CURRENTS_WMS_PROXY?.trim() || '',
  sstWmsProxy: import.meta.env.VITE_SST_WMS_PROXY?.trim() || '',
  windWmsProxy: import.meta.env.VITE_WIND_WMS_PROXY?.trim() || '',
});
