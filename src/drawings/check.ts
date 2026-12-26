import {
  MAX_ITEMS,
  MAX_ROWS,
  bars,
  clip,
  dial,
  isCount,
  isList,
  spans,
  timeline,
  token,
  units,
  visible,
} from './helpers';
import type { Print, Sketch } from './types';

/**
 * Checks what a puzzle's own drawing returned, which may not come from a helper. Building it again
 * with the helpers applies their limits. These functions give `null`, or throw, for anything that
 * the renderer cannot draw.
 */
export function checkSketch(sketch: Sketch | null | undefined): Sketch | null {
  switch (sketch?.kind) {
    case 'timeline':
      return isText(sketch.unit) ? timeline(sketch.at, sketch) : null;
    case 'bars':
      return bars(sketch.values, sketch);
    case 'spans':
      return spans(sketch.list);
    case 'dial':
      return sketch.marks.every((mark) => isText(mark.label))
        ? dial(sketch.of, sketch.marks)
        : null;
    case 'units':
      return isText(sketch.unit) && isText(sketch.container)
        ? units(sketch.count, sketch.sizes, sketch)
        : null;
    case 'cells':
      return isList(sketch.rows, isRow, MAX_ROWS)
        ? {
            kind: 'cells',
            rows: sketch.rows.map(({ name, items }) => ({
              name: clip(name),
              items: items.map(clip),
            })),
          }
        : null;
    default:
      return null;
  }
}

export function checkPrint(print: Print | null | undefined): Print | null {
  switch (print?.kind) {
    case 'marks':
      return isList(print.items, isMark) && [print.yes, print.no, print.each].every(isText)
        ? { ...print, items: print.items.map(({ on, text }) => ({ on, text: visible(text) })) }
        : null;
    case 'list':
      return isList(print.items, isItem)
        ? { kind: 'list', items: print.items.map(({ text }) => ({ text: visible(text) })) }
        : null;
    case 'token':
      return isText(print.text) && (print.pile === undefined || isCount(print.pile, MAX_ITEMS))
        ? {
            ...token(
              print.text,
              ICONS.find((icon) => icon === print.icon),
            ),
            ...(print.pile !== undefined && { pile: print.pile }),
          }
        : null;
    default:
      return null;
  }
}

const ICONS = ['bell', 'bell-off', 'problem'] as const;

/** Twice the longest value that a drawing can get. */
const MAX_TEXT = 4_000;

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= MAX_TEXT;

const isItem = (item: unknown): item is { text: string } =>
  isText((item as { text: unknown }).text);

const isMark = (item: unknown): item is { on: boolean; text: string } =>
  isItem(item) && typeof (item as { on?: unknown }).on === 'boolean';

const isRow = (row: unknown): row is { name: string; items: string[] } => {
  const { name, items } = row as { name: unknown; items: unknown };
  return isText(name) && isList(items, isText);
};
