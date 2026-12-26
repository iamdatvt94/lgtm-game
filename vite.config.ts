import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative URLs let the same build work on a domain root or on GitHub Pages.
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  // Pre-bundling moves the module away from its .wasm file and breaks loading in dev.
  optimizeDeps: { exclude: ['@jitl/quickjs-wasmfile-release-sync'] },
  test: { include: ['src/**/*.test.{ts,tsx}'] },
});
