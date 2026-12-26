import { defineConfig } from 'vite';

/** Builds the test page on its own, so it never ships with the game. */
export default defineConfig({
  root: import.meta.dirname,
  // The same as in the app's configuration.
  worker: { format: 'es' },
});
