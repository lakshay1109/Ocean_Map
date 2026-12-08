const env = import.meta.env ?? {};

export const CONFIG = Object.freeze({
  dataMode: env.VITE_DATA_MODE === 'demo' ? 'demo' : 'live',
  mapTilerKey: env.VITE_MAPTILER_KEY?.trim() || '',
  detectionGeoJsonUrl: env.VITE_DETECTION_GEOJSON_URL?.trim() || '',
  sentinelWmsProxy: env.VITE_SENTINEL1_WMS_PROXY?.trim() || '',
  sentinelFootprintsUrl: env.VITE_SENTINEL1_FOOTPRINTS_URL?.trim() || '',
  mpaGeoJsonProxy: env.VITE_MPA_GEOJSON_PROXY?.trim() || '',
  coastlinesGeoJsonUrl: env.VITE_COASTLINE_GEOJSON_PROXY?.trim() || '',
  shippingGeoJsonUrl: env.VITE_SHIPPING_GEOJSON_PROXY?.trim() || '',
  currentsWmsProxy: env.VITE_CURRENTS_WMS_PROXY?.trim() || '',
  sstWmsProxy: env.VITE_SST_WMS_PROXY?.trim() || '',
  windWmsProxy: env.VITE_WIND_WMS_PROXY?.trim() || '',
});
