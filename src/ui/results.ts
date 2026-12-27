import { IN_ENGLISH, type Language } from './language';

/**
 * A result as `compare` in `src/game/comparison.ts` writes it, and as the save keeps it, for the page.
 * Its few words of our own are translated. The rest is code, which is English everywhere.
 */
export function inWords({ code, texts }: Language, result: string) {
  const { lanes, results } = texts;
  const text = result
    .replace(/^Never finishes$/, () => lanes.neverFinishes)
    .replace(/^Unknown: the call failed$/, () => results.unknown)
    .replace(/^Throws ([^]*)$/, (_, message: string) => lanes.throws(message))
    .replace(/(?<=… )\((\d+) more characters\)$/, (_, count: string) =>
      results.moreCharacters(count),
    );
  return text === result ? { children: result, ...IN_ENGLISH } : { children: text, lang: code };
}
