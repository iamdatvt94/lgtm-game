/**
 * Writes characters that cannot be seen, or that change the direction of the text around them, as
 * `\uXXXX`. The only copy in `src/ui`: replace it with the one from `src/drawings` once that exists.
 */
export const display = (text: string): string =>
  text.replace(/[\p{C}\p{Z}]/gu, (char) =>
    char === ' ' || char === '\u200d' ? char : escape(char),
  );

/** The code of one character. */
export function escape(char: string): string {
  const code = char.codePointAt(0)!.toString(16);
  return code.length > 4 ? `\\u{${code}}` : `\\u${code.padStart(4, '0')}`;
}
