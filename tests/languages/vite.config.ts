import { join } from 'node:path';
import { mergeConfig } from 'vite';
import game from '../../vite.config';

const root = join(import.meta.dirname, '../..');

/** Builds the whole game with two made-up languages, so that they never ship with it. */
export default mergeConfig(game, {
  root,
  plugins: [
    {
      name: 'lgtm:made-up-languages',
      enforce: 'pre',
      resolveId: (id: string, importer?: string) =>
        id === './languages/files' && importer?.endsWith('/src/ui/language.ts')
          ? join(import.meta.dirname, 'files.ts')
          : null,
    },
  ],
  build: { outDir: join(root, 'test-results/languages-page'), emptyOutDir: true },
});
