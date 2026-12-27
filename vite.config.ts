import prefresh from '@prefresh/vite';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { inlineStylesInDevelopment, puzzleDiffs } from './scripts/diff-plugin.mjs';

/**
 * Vite wraps every `import()` in about 0.9 kB of code that first loads the styles of the chunk. Here
 * all styles are loaded by the page, so `import()` alone will do, and the build checks that.
 */
const plainImports: Plugin = {
  name: 'lgtm:plain-imports',
  apply: 'build',
  enforce: 'pre',
  load: (id) =>
    id === '\0vite/preload-helper.js' ? 'export const __vitePreload = (load) => load();' : null,
  generateBundle(_, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type === 'chunk' && !file.isEntry && file.viteMetadata?.importedCss.size)
        this.error(`${file.fileName} has its own styles, and nothing would load them.`);
    }
  },
};

export default defineConfig({
  // Relative URLs let the same build work on a domain root or on GitHub Pages.
  base: './',
  plugins: [await prefresh(), puzzleDiffs(), inlineStylesInDevelopment(), plainImports],
  // Without this the plugin compiles JSX to calls of `h`, which every file would have to import.
  oxc: { jsx: { runtime: 'automatic' } },
  // dist/.vite/manifest.json names the source of every built file. `pnpm check:size` reads it,
  // and the deployment removes it, because the page never asks for it.
  build: {
    manifest: true,
    // `modulepreload` only saves time: a browser without it asks for the puzzles a moment later. So
    // the page does not carry a stand-in for it.
    modulePreload: { polyfill: false },
    rolldownOptions: {
      output: {
        // Puzzles change more often than the game, and docs/ARCHITECTURE.md gives them a budget.
        // A drawing.ts belongs to the lanes, and a translation to its language. Both load later.
        codeSplitting: {
          groups: [{ name: 'puzzles', test: /[\\/]src[\\/]puzzles[\\/]([^\\/]+[\\/])?index\.ts/ }],
        },
      },
    },
  },
  worker: { format: 'es' },
  // Pre-bundling moves the module away from its .wasm file and breaks loading in dev.
  optimizeDeps: { exclude: ['@jitl/quickjs-wasmfile-release-sync'] },
  test: { include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'] },
});
