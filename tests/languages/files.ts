import type { About, LanguageFile } from '../../src/ui/languages/types';

/** Stands in for `src/ui/languages/files.ts` in the build of these tests. */
export const abouts: Record<string, About> = {
  './qaa/about.ts': { name: 'Lẩñgest', offer: 'Plẩy in Lẩñgest' },
  './qab/about.ts': { name: 'Bẩre', offer: 'Plẩy in Bẩre' },
};

export const files: Record<string, () => Promise<LanguageFile>> = {
  './qaa/index.ts': () => import('./qaa'),
  './qab/index.ts': () => import('./qab'),
};
