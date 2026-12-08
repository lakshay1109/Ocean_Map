# Global Ocean Oil Slick Intelligence

**BlueWatch** is a university-level Web GIS prototype for exploring satellite context and investigating potential marine oil-slick observations. It is designed as a SkyTruth sample submission and intentionally separates imagery, candidate observations, review states, and confirmed pollution evidence.

> **Scientific caution:** Satellite-derived slick signatures are not definitive proof of petroleum pollution. Additional investigation and validation are required.

## Project objectives

- Provide a responsive global Leaflet map and navigation across the Pacific, Atlantic, Indian, Arctic, and Southern oceans.
- Show real satellite-derived imagery as contextual information without claiming that the map detects oil.
- Load optional externally sourced GeoJSON observations and expose their provenance, acquisition metadata, review state, evidence link, and any source-provided confidence.
- Demonstrate UI workflows with clearly marked synthetic fixtures when demo mode is explicitly selected.
- Preserve a no-key startup path using OpenStreetMap tiles.

## Features

- OpenStreetMap standard raster tiles as the default basemap; no Leaflet or OSM API key. OSM attribution is shown in the map. The app makes ordinary visible tile requests only; it does not bulk download or prefetch tiles.
- Optional MapTiler Satellite basemap loaded through the documented TileJSON API when `VITE_MAPTILER_KEY` is configured. MapTiler keys are browser-visible: restrict allowed domains and quotas in MapTiler Cloud. Failure falls back to OSM.
- NASA GIBS VIIRS SNPP Corrected Reflectance True Color as a daily optical context overlay. It is not SAR or an oil-slick product.
- Optional Sentinel-1 SAR WMS proxy and observation-footprint GeoJSON feed.
- Five-ocean quick navigation, coordinate search, zoom/pan, geolocation, Leaflet scale, responsive controls, date filters, and classification filters.
- Optional independent controls for potential observations, Sentinel-1 footprints, protected areas, coastlines, shipping context, currents, sea-surface temperature, and wind. Unconfigured services show a message and no invented geometry.
- Observation popups and investigation panel include IDs, coordinates, acquisition date, satellite, classification, review status, source, evidence link, and confidence only when supplied by the source.
- GeoJSON coordinate/type validation, missing-field defaults, duplicate-ID removal, date validation, escaped popup content, error logging, and map-view GeoJSON export.
- Synthetic training fixtures for each ocean, available only when demo mode is explicitly selected. Their acquisition dates and confidence are null. They are invented examples, not observations or statistics.

## Detection methodology and scientific interpretation

No slick-detection algorithm is implemented. The app is an investigation client, not an automated classifier. To add a genuine workflow, a separately validated service must query licensed Sentinel-1 scenes, preprocess the SAR measurements, apply a documented algorithm or import a documented observation product, retain acquisition/platform/provenance and uncertainty metadata, and send candidate records for expert review. A displayed potential slick remains unverified until an authority supplies corroborating evidence.


Leaflet renders maps; it does not identify oil slicks. A real detection workflow needs appropriate SAR data, preprocessing, a validated detection algorithm or externally documented observation product, and expert investigation. Dark SAR signatures may be caused by biogenic surface films, low wind, rain, currents, internal waves, or other oceanographic conditions. Vessel proximity does not establish responsibility.

The statuses `potential_oil_slick`, `unverified_observation`, `reviewed_observation`, `natural_lookalike`, and `inconclusive_observation` describe source/user-supplied records. The app calculates no scientific confidence score. A confirmed pollution claim needs a source record with verification authority and evidence URL, then independent assessment.

The default configuration contains no real detection feed and shows no real-world detections. Synthetic demo mode is labeled in the map/status, every demo record uses a `DEMO-*` ID and `record_type: synthetic_demo`, and exported files retain that label.

## Technology stack

- HTML5, CSS3, JavaScript ES modules
- Leaflet 1.9.4
- Vite 6
- GeoJSON and Fetch API
- Node.js built-in test runner

## File structure

```text
.
├── .github/workflows/pages.yml
├── public/.nojekyll
├── src/
│   ├── data/config.js
│   ├── data/demoDetections.geojson
│   ├── main.js
│   ├── services/DetectionService.js
│   ├── services/MapLayers.js
│   ├── services/geospatial.js
│   ├── styles/main.css
│   └── utils/validation.js
├── tests/validation.test.js
├── .env.example
├── ATTRIBUTION.md
├── DATA_DICTIONARY.md
├── DEPLOYMENT.md
├── index.html
├── package.json
├── package-lock.json
└── vite.config.js
```

## Requirements and local development

Use Node.js 20.19+ or 22.12+ with npm. From the project root:

```sh
npm install
Copy-Item .env.example .env   # PowerShell; optional
npm run dev
```

The app starts without `.env`, an API key, or a detection feed. Open the local URL printed by Vite. Network access is needed for OSM/NASA map tiles. Vite chooses another port if 5173 is occupied.

Run validation tests and build:

```sh
npm test
npm run build
npm run verify:dist
npm run preview
```

The production output is `dist/`. `vite.config.js` sets `base: '/Ocean_Map/'` for the configured GitHub Pages project site at `lakshay1109/Ocean_Map`. Vite prefixes built JS, CSS, and imported assets with this path. Change the config if you rename the repository or deploy at a different path.

## API and service configuration

Copy `.env.example` to `.env`. Only public keys and URLs belong in `VITE_*` values because Vite bundles them into browser code. Never put passwords, OAuth client secrets, or private provider tokens there.

| Variable | Use | Notes |
| --- | --- | --- |
| `VITE_DATA_MODE` | `live` or `demo` | Default is `live`. Demo records are explicitly synthetic. |
| `VITE_MAPTILER_KEY` | Optional MapTiler Satellite basemap | Public browser key; set domain restrictions and quotas in MapTiler Cloud. OSM remains default. |
| `VITE_DETECTION_GEOJSON_URL` | Observation feed endpoint | Must return GeoJSON `FeatureCollection`; supply source, acquisition/observation time, method, classification, review status, evidence URL, and confidence semantics if available. |
| `VITE_SENTINEL1_WMS_PROXY` | Sentinel-1 imagery WMS proxy | Proxy must provide WMS 1.3.0 `sentinel-1` layer. Date controls send a WMS `TIME` interval. |
| `VITE_SENTINEL1_FOOTPRINTS_URL` | Catalog footprint feed | GeoJSON FeatureCollection from a real catalog query, with scene IDs, acquisition timestamps, platform, and source metadata. |
| `VITE_MPA_GEOJSON_PROXY` | Marine protected areas | GeoJSON FeatureCollection filtered to marine features. Keep Protected Planet token server-side and follow WDPA terms. |
| `VITE_COASTLINE_GEOJSON_PROXY` | Coastline overlay | Optional licensed GeoJSON. Coastlines are already present in the OSM basemap. |
| `VITE_SHIPPING_GEOJSON_PROXY` | Vessel/shipping context | Optional licensed and time-bounded GeoJSON. Proximity alone never demonstrates causation. |
| `VITE_CURRENTS_WMS_PROXY` | Ocean-current layer | Optional proxy to a currently supported documented service. Proxy must expose WMS layer `currents`. |
| `VITE_SST_WMS_PROXY` | Sea-surface temperature layer | Optional documented service proxy; proxy layer name `sea_surface_temperature`. |
| `VITE_WIND_WMS_PROXY` | Wind layer | Optional documented service proxy; proxy layer name `wind`. |

Proxy variables are URL configuration, not provider endpoints supplied by this project. Implement the configured contract server-side and validate licensing, authentication, CORS, and coverage. The app does not invent generic provider URLs or pretend unconfigured layers work.

## Satellite and contextual data sources

- **NASA GIBS / VIIRS:** public WMTS-compatible XYZ imagery used for daily optical context. The tile date is two UTC days behind today to reduce missing-latest-date tiles. It is not an oil detection product. [GIBS API documentation](https://nasa-gibs.github.io/gibs-api-docs/).
- **Copernicus Data Space / Sentinel-1 GRD:** SAR access is through documented authenticated APIs. A public static site cannot safely hold OAuth client secrets; use a server-side proxy for permitted WMS imagery/catalog results. [Sentinel-1 GRD API guide](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/S1GRD.html), [authentication](https://docs.sentinel-hub.com/api/latest/api/overview/authentication/).
- **Protected Planet / WDPA:** official API requires a token. Use a server-side proxy and review current access terms and redistribution rules. [API v4 documentation](https://api.protectedplanet.net/documentation).
- **Copernicus Marine:** current Data Store/Toolbox workflows replace retired legacy WMS/MOTU/OPeNDAP services. Credentials are required for programmatic access. [Service migration guidance](https://help.marine.copernicus.eu/en/articles/8612591-switching-from-old-services), [credential setup](https://help.marine.copernicus.eu/en/articles/8185007-copernicus-marine-toolbox-credentials-configuration).
- **Shipping / Global Fishing Watch:** no vessel feed is connected by default. Configure only a source you may use and cite its method and timestamp. Do not infer spill responsibility from a nearby track.

## Dataset attribution

Map attributions are visible in Leaflet. See [ATTRIBUTION.md](ATTRIBUTION.md) and follow provider terms. Standard OSM tiles are best-effort and governed by the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/). Do not bulk download or prefetch OSM tiles. MapTiler attribution is read from TileJSON metadata.

## GitHub Pages deployment

The included GitHub Actions workflow builds and deploys `dist/` on pushes to `main`.

1. Create an empty GitHub repository, for example `global-ocean-oil-monitor`.
2. In the project folder, run `git init -b main`, `git add .`, `git commit -m "Build BlueWatch ocean monitoring prototype"`, then `git remote add origin https://github.com/USERNAME/global-ocean-oil-monitor.git` and `git push -u origin main`. Never commit `.env`.
3. In GitHub, open **Settings → Pages** and choose **GitHub Actions** as the deployment source.
4. `.github/workflows/pages.yml` runs `npm ci`, `npm run build`, uploads `dist/`, and deploys it. The configured asset base supports `https://lakshay1109.github.io/Ocean_Map/`.
5. If configuring public service URLs, add them as GitHub repository **Variables** with the required `VITE_*` names. They become public browser configuration. Keep private service credentials in your proxy host.
6. Wait for the Actions deployment, open the URL shown in the Pages environment, and check the map, attribution, mobile layout, layer messages, and console.

For other static hosts, build with `npm run build` and publish `dist/` over HTTPS. Browser geolocation requires a secure context.

## Tests and limits

`npm test` checks date validation, malformed calendar dates, GeoJSON geometry and coordinate ranges, missing metadata defaults, duplicate IDs, and honest empty-export metadata. `npm run verify:dist` checks generated HTML, base-prefixed JS/CSS files, absence of raw source references, and Leaflet CSS. The Vite production build checks module resolution and bundling. External imagery and user proxies require live network access and provider credentials. No oil-slick detection algorithm or globally validated detection dataset is bundled.
