import { defineConfig } from 'tsup';

/**
 * Production build shared by every backend service (run from the service folder):
 *   tsup --config ../../tsup.config.ts
 * Each service's own code (including src/lib) is bundled into dist/index.js;
 * npm packages stay external and are installed in the Docker image.
 */
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node24',
  platform: 'node',
  clean: true,
  sourcemap: true,
});
