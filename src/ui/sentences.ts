/** A full-width mark, as in Chinese and Japanese, has its space inside. */
const FULL_WIDTH_END = /[。！？」』）]$/;

/** What stands between `text` and the next sentence: a space, or nothing after a full-width mark. */
export const gapAfter = (text: string): string => (FULL_WIDTH_END.test(text) ? '' : ' ');

/** Joins whole sentences as their language does. It leaves out the ones that are not there. */
export function sentences(...parts: readonly (string | false)[]): string {
  return parts
    .filter((part) => part !== false && part !== '')
    .reduce<string>((text, part) => (text ? `${text}${gapAfter(text)}${part}` : `${part}`), '');
}
