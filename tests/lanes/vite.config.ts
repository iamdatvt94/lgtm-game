import prefresh from '@prefresh/vite';
import { join } from 'node:path';
import { defineConfig } from 'vite';

const root = join(import.meta.dirname, '../..');

/** Builds the lanes' own page, so it never ships with the game. */
export default defineConfig({
  root,
  plugins: [await prefresh()],
  // Without this the plugin compiles JSX to calls of `h`, which every file would have to import.
  oxc: { jsx: { runtime: 'automatic' } },
  build: {
    outDir: join(root, 'test-results/lanes-page'),
    emptyOutDir: true,
    rollupOptions: { input: join(root, 'lanes.html') },
  },
  preview: {
    headers: {
      // Stricter than the game's policy: no inline style attribute gets through.
      'Content-Security-Policy':
        "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'",
    },
  },
});
