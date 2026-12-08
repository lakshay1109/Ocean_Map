# GitHub Pages deployment

## Automatic deployment

The workflow in `.github/workflows/pages.yml` deploys the static Vite build from `dist/` after a push to `main`.

1. Create an empty repository on GitHub, for example `global-ocean-oil-monitor`.
2. In this project folder, initialize Git if needed, add and commit the project, set the GitHub repository as `origin`, and push `main`.
3. Open the repository's **Settings → Pages** and select **GitHub Actions** under build and deployment.
4. The Pages workflow installs the lockfile dependencies, runs `npm run build`, uploads `dist`, and deploys it.
5. Check the job's deployment URL and test the live map, browser console, attribution, responsive layout, and no-credentials fallback.

Vite uses relative asset URLs (`base: './'`), so repository scoped URLs such as `https://USERNAME.github.io/global-ocean-oil-monitor/` work without hardcoding the GitHub repository name. Set `VITE_BASE_PATH=/repository-name/` only when a host requires an explicit absolute base.

## Service configuration

Repository variables may be used for public URLs and the optional browser-visible MapTiler key. All `VITE_*` values are included in the static JavaScript bundle. Never add Sentinel Hub credentials, Protected Planet tokens, Copernicus Marine credentials, or passwords as Vite variables. Put those in separately deployed serverless/backend proxies, restrict their scopes and allowed origins, and return only permitted, cited data.

## Manual/static hosting

Run `npm ci`, `npm test`, and `npm run build`, then publish `dist/` to a static host. Configure service URLs at build time and use HTTPS for geolocation.
