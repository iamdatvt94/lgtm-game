import type { About, LanguageFile } from './types';

/** Every language that is finished, by path. English is not here, because it is always loaded. */
export const abouts = import.meta.glob<About>('./*/about.ts', { eager: true, import: 'about' });

/** The rest of each language, in a file of its own. */
export const files = import.meta.glob<LanguageFile>('./*/index.ts');
