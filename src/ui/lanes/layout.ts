/** Sizes and times that the drawing of the input and the lanes share. Units are pixels at 16px text. */

export interface Columns {
  /** The left edge of the first column. Names stand to the left of it. */
  left: number;
  width: number;
  /** The centre of a column. Item n of the input stands above result n. */
  x(index: number): number;
}

const RIGHT = 10;

export const gutter = (width: number): number => (width < 420 ? 70 : width > 700 ? 104 : 84);

export function columns(count: number, width: number): Columns {
  const left = gutter(width);
  const column = Math.min((width - left - RIGHT) / Math.max(count, 1), width > 700 ? 190 : 92);
  return { left, width: column, x: (index) => left + column * (index + 0.5) };
}

const START = 120;
const PER_ITEM = 80;
const PRINTING = 420;
const AFTER_MATCH = 60;
export const SPLIT = 220;

export interface Timing {
  /** When an item appears. Items after the first difference wait until the lanes have parted. */
  shows(index: number): number;
  /** How many items have printed at a time. */
  printed(time: number): number;
  /** When the lanes part. The same as `end` when they match. */
  split: number;
  end: number;
}

export function timing(count: number, at: number | null): Timing {
  const until = at === null ? Math.max(count, 1) : at + 1;
  // The pace depends on the whole list, or it would tell where the lanes are going to part.
  const each = Math.min(PER_ITEM, PRINTING / Math.max(count, 1));
  const last = START + until * each;
  const end = last + (at === null ? AFTER_MATCH : SPLIT);
  return {
    shows: (index) => (index < until ? START + index * each : end),
    printed: (time) => Math.max(0, Math.min(until, Math.floor((time - START) / each + 1e-6) + 1)),
    split: at === null ? end : last,
    end,
  };
}
