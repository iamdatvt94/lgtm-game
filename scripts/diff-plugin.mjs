import { runnerImport } from 'vite';
import { diffLines } from './lib/diff.mjs';

/** @import { Plugin } from 'vite' */
/** @import { Puzzle } from '../src/puzzles/types' */

const REQUEST = /[\\/]src[\\/]puzzles[\\/][^\\/]+[\\/]index\.ts\?diff$/;

/**
 * Makes `src/puzzles/<id>/index.ts?diff` export the diff of that puzzle as plain data: `DiffLine[]`.
 * It is made from `before` and `after` only, so nothing else about the puzzle can reach it.
 *
 * @returns {Plugin}
 */
export function puzzleDiffs() {
  return {
    name: 'lgtm:puzzle-diffs',
    load: {
      filter: { id: REQUEST },
      async handler(id) {
        const file = id.slice(0, -'?diff'.length);
        // Vite marks `runnerImport` as experimental, so check this when you upgrade Vite.
        // Runs the file again on every load, so that an edit shows at once in development.
        const { module, dependencies } =
          /** @type {{ module: Record<string, Puzzle>, dependencies: string[] }} */ (
            await runnerImport(file)
          );
        for (const dependency of dependencies) this.addWatchFile(dependency);
        const [puzzle, ...others] = Object.values(module);
        if (!puzzle || others.length > 0) this.error(`${file} must export one puzzle.`);
        return `export default ${JSON.stringify(diffLines(puzzle.before, puzzle.after))};`;
      },
    },
  };
}

/**
 * Vite adds style elements in development only. The built page keeps the strict policy.
 *
 * @returns {Plugin}
 */
export function inlineStylesInDevelopment() {
  return {
    name: 'lgtm:inline-styles-in-development',
    apply: 'serve',
    transformIndexHtml: (html) =>
      html.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'"),
  };
}
