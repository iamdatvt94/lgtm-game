/**
 * Fits text to a width without hiding a difference. A picture cannot show every character: some are
 * invisible, some look like others, and some change the order of the text around them. Those become
 * codes such as `\u00a0`. Widths are in ems of the code font.
 */
import { visible } from '../../drawings';

/** A little wider than the widest font in `--mono`, so that text never runs out of its cell. */
const NARROW = 0.605;
const WIDE = 1.25;
const MORE = '…';

/** Joins the character before it, so alone it cannot be seen. */
const JOINS = /[\p{M}\u200d]/u;
const PICTURE = /\p{Extended_Pictographic}/u;

export interface Piece {
  before: string;
  /** The part that differs from the other text. Empty when the texts are equal. */
  changed: string;
  after: string;
}

/**
 * As `visible` writes the characters that it replaces, but shorter for a character of two units:
 * `\u{10000}`. The longest code then fits the narrowest lane with a mark on both sides.
 */
function escape(char: string): string {
  const code = char.codePointAt(0)!.toString(16);
  return char.length > 1 ? `\\u{${code}}` : `\\u${code.padStart(4, '0')}`;
}

/** `visible`, and where two texts differ, a code for each character that may look like another one. */
function displayed(char: string, atDifference: boolean): string {
  if (atDifference) {
    if (char === ' ') return '␣';
    if (/[\p{Z}\u200d]/u.test(char) || (char > '\u017f' && !PICTURE.test(char)))
      return escape(char);
  }
  return visible(char) === char ? char : escape(char);
}

function charWidth(char: string): number {
  if (char.length > 2) return char.length * NARROW;
  if (JOINS.test(char)) return 0;
  return char < '\u1100' || char === MORE || char === '␣' ? NARROW : WIDE;
}

export const textWidth = (text: string): number =>
  Array.from(text).reduce((sum, char) => sum + charWidth(char), 0);

/** Where two texts differ: the equal characters at the start and at the end. */
function split(a: string[], b: string[]): { start: number; end: number } {
  const shortest = Math.min(a.length, b.length);
  let start = 0;
  while (start < shortest && a[start] === b[start]) start++;
  let end = 0;
  while (end < shortest - start && a.at(-1 - end) === b.at(-1 - end)) end++;
  // Ends at the end of a word: `false` and `true` differ as words, although both end in `e`.
  const isInWord = () =>
    /\w/.test(a.at(-end)!) && /\w/.test((a.at(-1 - end) ?? '') + (b.at(-1 - end) ?? ''));
  while (end > 0 && end < Math.max(a.length, b.length) - start && isInWord()) end--;
  return { start, end };
}

/**
 * Shortens two texts to `max`. Both start at the same character, and when they differ, both show the
 * first difference. The result differs whenever the texts do.
 */
export function fitPair(a: string, b: string, max = Infinity): [Piece, Piece] {
  const chars = [Array.from(a), Array.from(b)] as const;
  const { start, end } = split(...chars);
  const same = a === b;

  const shown = chars.map((text) => {
    let joined = !same;
    return text.map((char, index) => {
      if (same || index < start) return displayed(char, false);
      if (index === start) return displayed(char, true);
      // A mark that joins the differing character is part of the difference.
      joined &&= JOINS.test(char);
      return displayed(char, joined);
    });
  });

  const width = (text: string[]) => text.reduce((sum, char) => sum + charWidth(char), 0);
  const fits = shown.every((text) => width(text) <= max);
  let from = 0;
  if (!fits && !same) {
    // Keep some of the equal text before the difference, and more room after it.
    const head = shown[0]!.slice(0, start);
    const widest = Math.max(...shown.map((text) => charWidth(text[start] ?? '')));
    const room = Math.max(0, Math.min(max * 0.4, max - widest - 2 * NARROW));
    if (width(head) > room) {
      from = start;
      let used = NARROW;
      while (from > 0 && (used += charWidth(head[from - 1]!)) <= room) from--;
    }
  }

  const cut = (text: string[]): Piece => {
    const lead = from > 0 ? MORE : '';
    let to = text.length;
    let used = lead ? NARROW : 0;
    if (used + width(text.slice(from)) > max) {
      to = from;
      while (to < text.length && (used += charWidth(text[to]!)) <= max - NARROW) to++;
      if (!same) to = Math.max(to, Math.min(start + 1, text.length));
    }
    const changedTo = Math.min(to, text.length - (same ? 0 : end));
    const changedFrom = same ? to : Math.min(start, to);
    return {
      before: lead + text.slice(from, changedFrom).join(''),
      changed: text.slice(changedFrom, Math.max(changedFrom, changedTo)).join(''),
      after:
        text.slice(Math.max(changedFrom, changedTo), to).join('') + (to < text.length ? MORE : ''),
    };
  };
  return [cut(shown[0]!), cut(shown[1]!)];
}

export const whole = ({ before, changed, after }: Piece): string => before + changed + after;

/** One text on its own. */
export const fit = (text: string, max?: number): string => whole(fitPair(text, text, max)[0]);

/** SVG draws a row of spaces as one. The text is only a picture, so no one copies these. */
export const keepSpaces = (text: string): string => text.replaceAll(' ', '\u00a0');
