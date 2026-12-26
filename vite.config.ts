import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { inlineStylesInDevelopment, puzzleDiffs } from './scripts/diff-plugin.mjs';

export default defineConfig({
  // Relative URLs let the same build work on a domain root or on GitHub Pages.
  base: './',
  plugins: [react(), puzzleDiffs(), inlineStylesInDevelopment()],
  // dist/.vite/manifest.json names the source of every built file. `pnpm check:size` reads it,
  // and the deployment removes it, because the page never asks for it.
  build: { manifest: true },
  worker: { format: 'es' },
  // Pre-bundling moves the module away from its .wasm file and breaks loading in dev.
  optimizeDeps: { exclude: ['@jitl/quickjs-wasmfile-release-sync'] },
  test: { include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'] },
});
