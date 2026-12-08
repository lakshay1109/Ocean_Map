import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    // Relative asset URLs work on repository-scoped GitHub Pages paths.
    base: env.VITE_BASE_PATH || './',
  };
});
