import prefresh from '@prefresh/vite';
import { join } from 'node:path';
import { defineConfig } from 'vite';

const root = join(import.meta.dirname, '../..');

/** Builds the museum's own page, so it never ships with the game. */
export default defineConfig({
  root,
  plugins: [await prefresh()],
  // Without this the plugin compiles JSX to calls of `h`, which every file would have to import.
  oxc: { jsx: { runtime: 'automatic' } },
  worker: { format: 'es' },
  build: {
    outDir: join(root, 'test-results/museum-page'),
    emptyOutDir: true,
    rollupOptions: { input: join(root, 'museum.html') },
  },
  preview: {
    headers: {
      // The game's policy, from index.html.
      'Content-Security-Policy':
        "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'",
    },
  },
});
