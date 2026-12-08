import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const indexPath = path.join(dist, 'index.html');
const base = '/Ocean_Map/';

assert.ok(existsSync(indexPath), 'dist/index.html must exist');
const html = readFileSync(indexPath, 'utf8');
assert.match(html, /id="app"/, 'application mount root is missing');
assert.doesNotMatch(html, /(?:src|href)="(?:\.\/|\/)src\/(?:main|style|index)\.(?:js|jsx|css)"/, 'production HTML references source files');

const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map((match) => match[1])
  .filter((url) => url.includes('/assets/'));
const jsRefs = references.filter((url) => url.endsWith('.js'));
const cssRefs = references.filter((url) => url.endsWith('.css'));
assert.ok(jsRefs.length > 0, 'compiled JavaScript bundle reference is missing');
assert.ok(cssRefs.length > 0, 'compiled CSS bundle reference is missing');

for (const url of [...jsRefs, ...cssRefs]) {
  assert.ok(url.startsWith(`${base}assets/`), `asset does not use ${base}: ${url}`);
  const relativePath = decodeURIComponent(url.slice(base.length));
  assert.ok(existsSync(path.join(dist, relativePath)), `referenced asset is missing: ${relativePath}`);
}

for (const cssUrl of cssRefs) {
  const cssPath = path.join(dist, decodeURIComponent(cssUrl.slice(base.length)));
  const css = readFileSync(cssPath, 'utf8');
  assert.match(css, /\.leaflet-container/, 'Leaflet stylesheet is not bundled');
  const resources = [...css.matchAll(/url\(([^)]+)\)/g)]
    .map((match) => match[1].trim().replace(/^['"]|['"]$/g, ''));
  for (const resource of resources) {
    if (resource.startsWith('data:') || resource.startsWith('#') || /^https?:/i.test(resource)) continue;
    const decoded = decodeURIComponent(resource);
    assert.ok(existsSync(path.resolve(path.dirname(cssPath), decoded)), `CSS asset is missing: ${resource}`);
  }
}

const jsPath = path.join(dist, decodeURIComponent(jsRefs[0].slice(base.length)));
const js = readFileSync(jsPath, 'utf8');
assert.match(js, /NASA GIBS/, 'application bundle does not contain the existing map integration');
assert.ok(existsSync(path.join(dist, '.nojekyll')), 'public/.nojekyll was not copied to dist');

const outputFiles = readdirSync(path.join(dist, 'assets'));
console.log(`Production artifact verified: ${jsRefs.length} JS, ${cssRefs.length} CSS reference(s), ${outputFiles.length} asset file(s), base ${base}.`);
