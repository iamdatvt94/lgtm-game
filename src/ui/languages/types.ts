import type { Refusal } from '../../engine/types';
import type { PuzzleTexts } from '../../puzzles/types';
import type { Texts } from './en';

export type { Texts };

/**
 * `src/ui/languages/<code>/about.ts` exports this as `about`. It is all that the first screen loads
 * of a language, and it is what offers the language. So add it last, when everything else is there.
 */
export interface About {
  /** The name of the language in the language itself. */
  name: string;
  /** Offers the game to someone whose browser prefers this language. */
  offer: string;
}

/** What `src/ui/languages/<code>/index.ts` exports. A player loads it only for that language. */
export interface LanguageFile {
  texts: Texts;
  /** What the engine says about refused input. */
  refusals: Readonly<Record<Refusal, string>>;
  /** By the path of the file from `src/ui/languages/<code>`, as `import.meta.glob` gives them. */
  puzzles: Readonly<Record<string, PuzzleTexts>>;
}
