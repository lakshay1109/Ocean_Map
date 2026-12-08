import { defineConfig } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const githubPagesBase = '/Ocean%20_Map/';

export default defineConfig({
  // GitHub Pages project site for the repository named "Ocean _Map".
  base: '/Ocean%20_Map/',
  plugins: [
    {
      name: 'preserve-encoded-pages-base',
      apply: 'build',
      writeBundle(outputOptions) {
        // Vite normalizes %20 to a literal space in emitted HTML. Keep the
        // encoded path so the generated deployment URLs match the repo URL.
        const normalizedBase = decodeURIComponent(githubPagesBase);
        const outputDirectory = outputOptions.dir || 'dist';
        const indexPath = resolve(outputDirectory, 'index.html');
        const html = readFileSync(indexPath, 'utf8');
        writeFileSync(indexPath, html.replaceAll(normalizedBase, githubPagesBase));
      },
    },
  ],
});
