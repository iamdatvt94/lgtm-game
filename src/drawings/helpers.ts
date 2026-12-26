import { show } from './parse';
import type { Print, Sketch } from './types';

/**
 * The helpers a puzzle's `drawing.ts` uses. Each takes any value and returns plain data, or `null`
 * for a value it cannot draw truthfully. The game then draws that value automatically.
 */

type Kind<Shape, Name> = Extract<Shape, { kind: Name }>;
type Options<Name> = Omit<Kind<Sketch, Name>, 'kind' | 'at' | 'values' | 'count' | 'sizes'>;

export const MAX_ITEMS = 60;
export const MAX_ROWS = 8;
const MAX_TEXT = 200;

/**
 * Text as the player should see it: characters that are invisible, or that reorder the text around
 * them, are written as `\uXXXX`. Use it for any text from the player or the sandbox.
 */
export const visible = (text: string): string =>
  text.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, (character) =>
    character
      .split('')
      .map((unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, '0')}`)
      .join(''),
  );

/** Makes text visible and shortens it, without cutting a character pair in half. */
export const clip = (text: string): string => {
  const shown = visible(text);
  return shown.length > MAX_TEXT
    ? `${shown.slice(0, MAX_TEXT).replace(/[\ud800-\udbff]$/, '')}…`
    : shown;
};

/** A number that fits a scale. It leaves out -0, which a label would print as 0. */
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Math.abs(value) <= 1e15 && !Object.is(value, -0);

export const isCount = (value: unknown, max: number): value is number =>
  isNumber(value) && Number.isInteger(value) && value >= 0 && value <= max;

export const isList = <Item>(
  value: unknown,
  isItem: (item: unknown) => item is Item,
  max = MAX_ITEMS,
): value is Item[] =>
  Array.isArray(value) && value.length > 0 && value.length <= max && [...value].every(isItem);

const isSpan = (value: unknown): value is [number, number] =>
  isList(value, isNumber) && value.length === 2 && value[0]! <= value[1]!;

const isLength = (value: unknown) => value === undefined || (isNumber(value) && value > 0);

const isBoolean = (value: unknown) => typeof value === 'boolean';

const withAside = <Rest extends { aside?: string }>(options: Rest): Rest =>
  options.aside === undefined ? options : { ...options, aside: clip(options.aside) };

export const timeline = (at: unknown, options: Options<'timeline'>): Sketch | null =>
  isList(at, isNumber) && isLength(options.ruler)
    ? { kind: 'timeline', at, ...withAside(options) }
    : null;

export const bars = (values: unknown, options: Options<'bars'> = {}): Sketch | null =>
  isList(values, isNumber) ? { kind: 'bars', values, ...withAside(options) } : null;

/** A range that ends before it starts has no honest picture, so it gives `null`. */
export const spans = (list: unknown): Sketch | null =>
  isList(list, isSpan) ? { kind: 'spans', list } : null;

/** A face with up to 60 steps. */
export const dial = (
  of: number,
  marks: { at: unknown; label: string; hand?: boolean }[],
): Sketch | null => {
  const isMark = (mark: unknown): mark is Kind<Sketch, 'dial'>['marks'][number] => {
    const { at } = mark as { at: unknown };
    return isNumber(at) && at >= 0 && at < of;
  };
  return isCount(of, MAX_ITEMS) && isList(marks, isMark) ? { kind: 'dial', of, marks } : null;
};

/** For up to 60 things and 6 containers, each of up to 200 things. */
export const units = (count: unknown, sizes: unknown, options: Options<'units'>): Sketch | null =>
  isCount(count, MAX_ITEMS) &&
  isList(sizes, (size): size is number => isCount(size, 200) && size > 0, 6)
    ? { kind: 'units', count, sizes, ...options }
    : null;

/** `list` must hold only `true` and `false`. */
export const marks = (
  list: unknown,
  options: Omit<Kind<Print, 'marks'>, 'kind' | 'items'>,
): Print | null =>
  isList(list, isBoolean)
    ? { kind: 'marks', items: list.map((on) => ({ on, text: show(on) })), ...options }
    : null;

export const token = (text: string, icon?: Kind<Print, 'token'>['icon']): Print => ({
  kind: 'token',
  text: clip(text),
  ...(icon && { icon }),
});

/** Such as `pile(count, 'box', 'boxes')`. A large pile is written, not drawn. */
export const pile = (count: unknown, one: string, many: string): Print | null =>
  isCount(count, 1e15)
    ? {
        ...(token(`${count} ${count === 1 ? one : many}`) as Kind<Print, 'token'>),
        ...(count <= MAX_ITEMS && { pile: count }),
      }
    : null;
