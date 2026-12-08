# Data dictionary

| Field / layer | Type | Meaning | Important limitation |
| --- | --- | --- | --- |
| NASA GIBS / VIIRS SNPP Corrected Reflectance True Color | Daily raster tiles | Satellite browse imagery used as broad visual context | Optical browse imagery; not SAR, not an oil slick classifier; clouds and acquisition gaps affect visibility. Display date trails UTC today by two days. |
| Sentinel-1 SAR proxy | Optional WMS raster | Whatever Sentinel-1 layer the operator's proxy serves | Not enabled by default. A SAR dark feature is an ambiguous candidate; no slick detection or spill confirmation is performed here. |
| Protected Planet / WDPA proxy | Optional GeoJSON `FeatureCollection` | Marine protected area context features | No default data is bundled. Verify current source date, license, and conditions. |
| Detection feed feature | Optional GeoJSON feature | User-configured external observation record | Must have `properties.observation_time` in ISO 8601 UTC to pass date filtering. Rendered as a potential observation, not a confirmed spill. |
| `properties.label` | String | Optional display label | Escaped before popup rendering. |
| `properties.status` | String | Provider review status | Defaults visually to “Unreviewed”; does not independently validate the provider status. |
| `properties.source` | String | Observation origin / provider name | Feed owner should provide a citation or stable source identifier. |
| `properties.confidence` | Number or string | Provider's stated confidence, if any | Scale and meaning must be defined by provider. The UI does not calculate it. |
| `observation_time` | ISO 8601 string | Observation/acquisition time | UTC recommended; current filter compares strings and expects normalized ISO format. |
| Empty export `metadata.detection_status` | String | Explains no-feed or configured-feed state | Zero features does not indicate absence of slicks. |
