import type { Refusal } from '../../src/engine/types';
import { puzzles } from '../../src/puzzles';
import type { PuzzleTexts } from '../../src/puzzles/types';
import { en } from '../../src/ui/languages/en';
import type { LanguageFile } from '../../src/ui/languages/types';

/**
 * A language that nobody speaks: every text of the game in marks and about 40 % longer, with the
 * tallest accents. A text that a test finds without the marks was left out.
 */
const FILLER = 'ẩñ Übergrößen ỗçê dữ liệu ấy';

export function longer(text: string): string {
  const [, before, words, after] = /^(\s*(?:- )?)([^]*?)(\s*)$/.exec(text)!;
  if (words === '') return text;
  const more = FILLER.repeat(20).slice(0, Math.max(2, Math.round(words!.length * 0.4) - 1));
  return `${before}⟦${words} ${more.trim()}⟧${after}`;
}

function translate<Value>(value: Value): Value {
  if (typeof value === 'string') return longer(value) as Value;
  if (Array.isArray(value)) return value.map(translate) as Value;
  if (typeof value === 'function')
    return ((...args: unknown[]) => translate(value(...args))) as Value;
  // A part of the page that a text was given. It is not a text.
  if (value === null || typeof value !== 'object' || 'type' in value) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [key, translate(inner)]),
  ) as Value;
}

/** Has every sentence, so that this file needs no list of them. */
const everything = new Proxy<Record<string, string>>(
  {},
  {
    get: (_, text) => longer(String(text)),
    getOwnPropertyDescriptor: (_, text) => ({
      value: longer(String(text)),
      configurable: true,
      enumerable: true,
    }),
  },
);

export const long: LanguageFile = {
  texts: translate(en),
  refusals: everything as Record<Refusal, string>,
  puzzles: Object.fromEntries(
    puzzles.map(({ id, title, spec, message, explanation, incident = '' }) => [
      `../../../puzzles/${id}/qaa.ts`,
      {
        title: longer(title),
        spec: spec.split('\n').map(longer).join('\n'),
        message: longer(message),
        explanation: longer(explanation),
        incident: longer(incident),
        refusals: everything,
        words: everything,
      } satisfies PuzzleTexts,
    ]),
  ),
};

/** A language that has no puzzles yet, and no sentence of the engine. */
export const bare: LanguageFile = {
  texts: long.texts,
  refusals: {} as Record<Refusal, string>,
  puzzles: {},
};
