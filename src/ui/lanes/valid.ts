import type { Print, Sketch } from '../../drawings';

/**
 * A puzzle's own drawing can return anything, whatever its type says. These check everything that
 * the renderers rely on, so that a bad drawing costs a picture and never the page.
 */

type Check = (value: unknown) => boolean;

const MAX_ITEMS = 200;

const isText: Check = (value) => typeof value === 'string';
const isNumber: Check = (value) => Number.isFinite(value) && Math.abs(value as number) <= 1e15;
const isCount =
  (min: number, max: number): Check =>
  (value) =>
    Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
const optional =
  (check: Check): Check =>
  (value) =>
    value === undefined || check(value);
const oneOf =
  (...values: unknown[]): Check =>
  (value) =>
    values.includes(value);
const list =
  (check: Check, min = 1, max = MAX_ITEMS): Check =>
  (value) =>
    // `Array.from` also visits holes, which `every` skips.
    Array.isArray(value) &&
    value.length >= min &&
    value.length <= max &&
    Array.from(value).every(check);
const shape =
  (fields: Record<string, Check>): Check =>
  (value) =>
    typeof value === 'object' &&
    value !== null &&
    Object.entries(fields).every(([key, check]) => check((value as Record<string, unknown>)[key]));

const isFlag = optional((value) => typeof value === 'boolean');

const PRINTS: Record<Print['kind'], Check> = {
  marks: shape({
    items: list(shape({ on: (value) => typeof value === 'boolean', text: isText })),
    yes: isText,
    no: isText,
    each: isText,
  }),
  list: shape({ items: list(shape({ text: isText })) }),
  token: shape({
    text: isText,
    icon: optional(oneOf('bell', 'bell-off', 'problem')),
    pile: optional(isCount(0, 1e15)),
  }),
};

const SKETCHES: Record<Sketch['kind'], Check> = {
  timeline: shape({
    at: list(isNumber),
    unit: isText,
    ruler: optional((value) => isNumber(value) && (value as number) >= 0),
    aside: optional(isText),
  }),
  bars: shape({ values: list(isNumber), aside: optional(isText) }),
  spans: shape({
    list: list(
      (span) => list(isNumber, 2, 2)(span) && (span as number[])[0]! <= (span as number[])[1]!,
    ),
  }),
  dial: (value) =>
    shape({ of: isCount(1, 1e6) })(value) &&
    shape({
      marks: list(
        shape({
          at: (at) =>
            isNumber(at) && (at as number) >= 0 && (at as number) < (value as { of: number }).of,
          label: isText,
          hand: isFlag,
        }),
        1,
        12,
      ),
    })(value),
  units: shape({
    count: isCount(0, MAX_ITEMS),
    sizes: list(isCount(1, MAX_ITEMS), 1, 12),
    unit: isText,
    container: isText,
  }),
  cells: shape({ rows: list(shape({ name: isText, items: list(isText, 0) }), 1, 50) }),
};

function passes(checks: Record<string, Check>, value: unknown): boolean {
  try {
    const { kind } = value as { kind: string };
    return Object.hasOwn(checks, kind) && checks[kind]!(value);
  } catch {
    // `null`, or a property that throws when it is read.
    return false;
  }
}

export const isPrint = (value: unknown): value is Print => passes(PRINTS, value);
export const isSketch = (value: unknown): value is Sketch => passes(SKETCHES, value);
