import type { Drawing, Print, Sketch } from '../../drawings';
import type { PuzzleTexts } from '../../puzzles/types';
import { lookUp } from '../languages/lookUp';

const files = import.meta.glob<Drawing>('../../puzzles/*/drawing.ts', {
  eager: true,
  import: 'drawing',
});

type Words = NonNullable<PuzzleTexts['words']>;

/** A drawing in other words stays the same object, because a new one would draw everything again. */
const translated = new WeakMap<Words, Drawing>();

/**
 * The drawing that a puzzle brings, if it has one. Without it, the pictures are automatic. `words`
 * are its words in another language.
 */
export function drawingOf(puzzleId: string, words?: Words): Drawing | undefined {
  const drawing = files[`../../puzzles/${puzzleId}/drawing.ts`];
  if (!drawing || !words) return drawing;
  const known = translated.get(words);
  if (known) return known;

  const say = (text: string) => lookUp(words, text) ?? text;
  /** Translates the texts of the picture itself. Those in its lists are values, and stay. */
  const inWords = <Picture extends Sketch | Print>(picture: Picture | null | undefined) =>
    picture
      ? (Object.fromEntries(
          Object.entries(picture).map(([key, value]) => [
            key,
            typeof value === 'string' && key !== 'kind' && key !== 'icon' ? say(value) : value,
          ]),
        ) as Picture)
      : null;
  const next: Drawing = {
    input: (...args) => inWords(drawing.input?.(...args)),
    output: (value) => inWords(drawing.output?.(value)),
  };
  translated.set(words, next);
  return next;
}
