import type { Puzzle } from '../puzzles/types';
import type { Comparison } from './comparison';
import { MAX_MISSES, SHIFT_LENGTH } from './rules';
import { isAhead, isFromFuture } from './daily';
import { recordDecisions, type GetStorage } from './logStorage';
import { isLastReview, type Result, type Shift } from './shift';

const KEY = 'lgtm.daily';
/** A save from the future that a real shift replaced. It waits here until its number is real. */
export const KEPT_KEY = `${KEY}.kept`;
const VERSION = 1;

/** Only the kept save is ever removed, so a storage without `removeItem` still saves the shift. */
type DailyStorage = () => ReturnType<GetStorage> & Partial<Pick<Storage, 'removeItem'>>;

/**
 * Saves `shift` unless another tab already saved a later shift or more progress. Its decisions go
 * to the log first, and so do those of the save it may replace, because reading a save logs them.
 *
 * `today` is the number of today's shift. A shift from the future is treated as absent: it is not
 * saved, and a save that holds one is replaced like no save at all. That save is first kept under
 * `KEPT_KEY`, unchanged, so a clock that is wrong now cannot cost a real shift. One save is kept: of
 * two, the one that is ahead. Once the kept save is no longer from the future, it becomes the save
 * again if it is ahead of the save and of `shift`.
 *
 * The key is removed only by a later call that reads a save ahead of the kept one. So a write that
 * fails loses nothing, and a tab with another day that replaces the save during this call costs at
 * most what was played since the copy. One gap is left: between the last check of the key and its
 * removal, the other tab can put a newer copy there, and that one is removed.
 */
export function saveDaily(
  shift: Shift,
  puzzles: readonly Puzzle[],
  today: number,
  storage: DailyStorage = () => localStorage,
): void {
  const [text, saved] = read(KEY, puzzles, storage);
  // The kept shift was decided before `shift`, so it is also logged before it.
  const [keptText, kept] = read(KEPT_KEY, puzzles, storage);
  recordDecisions(shift, storage);
  const absent = (daily: Shift) => isFromFuture(daily, today);
  if (absent(shift)) return;
  const queue = shift.queue.map(({ id }) => id);
  try {
    const store = storage();
    if (saved && absent(saved)) {
      if (!kept || isAhead(saved, kept)) {
        // The copy is written and read back before the save is replaced. If that fails, it stays.
        store.setItem(KEPT_KEY, text!);
        if (store.getItem(KEPT_KEY) !== text) return;
      }
    } else if (kept && !absent(kept)) {
      if ((!saved || isAhead(kept, saved)) && !isAhead(shift, kept)) {
        // Another tab may have saved since the read. Then nothing is done: the next save decides.
        if (store.getItem(KEY) !== text) return;
        store.setItem(KEY, keptText!);
        return;
      }
      if (saved && isAhead(saved, kept) && store.getItem(KEPT_KEY) === keptText) {
        store.removeItem?.(KEPT_KEY);
      }
    }
    if (saved && !absent(saved) && !isAhead(shift, saved)) return;
    store.setItem(KEY, JSON.stringify({ ...shift, version: VERSION, queue }));
  } catch {
    // Blocked or full storage only costs the player their progress on reload.
  }
}

/**
 * Returns the saved shift, or `null` when there is none that can be trusted. Its decisions are
 * added to the log, whatever day they belong to, so that no later save can replace them unlogged.
 */
export function loadDaily(
  puzzles: readonly Puzzle[],
  storage: GetStorage = () => localStorage,
): Shift | null {
  return read(KEY, puzzles, storage)[1];
}

/** The text under `key` and the shift it holds, if it can be trusted. The shift is logged. */
function read(
  key: string,
  puzzles: readonly Puzzle[],
  storage: GetStorage,
): [string | null, Shift | null] {
  let text: string | null = null;
  let shift: Shift | null = null;
  try {
    text = storage().getItem(key);
    shift = parse(JSON.parse(text ?? 'null'), puzzles);
  } catch {
    // Storage that cannot be read and text that is not JSON both mean that there is no shift.
  }
  if (shift) recordDecisions(shift, storage);
  return [text, shift];
}

function parse(data: unknown, puzzles: readonly Puzzle[]): Shift | null {
  if (!isRecord(data) || data.version !== VERSION) return null;
  const { status, number, tried, results } = data;
  if (typeof number !== 'number' || !Number.isInteger(number)) return null;
  if (status !== 'reviewing' && status !== 'reviewed' && status !== 'finished') return null;
  if (!isTried(tried) || !Array.isArray(results) || !results.every(isResult)) return null;

  const queue = parseQueue(data.queue, puzzles);
  if (!queue || results.length > queue.length) return null;

  const shift: Shift = { status, number, queue, results, tried };
  const consistent = {
    reviewing: !isLastReview(shift),
    reviewed: results.length > 0 && tried.length === 0,
    finished: isLastReview(shift),
  };
  return consistent[status] ? shift : null;
}

function parseQueue(ids: unknown, puzzles: readonly Puzzle[]): Puzzle[] | null {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > SHIFT_LENGTH) return null;
  if (new Set(ids).size !== ids.length) return null;
  const queue = ids.map((id) => puzzles.find((puzzle) => puzzle.id === id));
  return queue.every((puzzle) => puzzle !== undefined) ? queue : null;
}

function isResult(value: unknown): value is Result {
  if (!isRecord(value) || !isMisses(value.misses)) return false;
  if (value.decision === 'broken') return isComparison(value.proof);
  return value.decision === 'approved' || value.decision === 'blocked';
}

function isComparison(value: unknown): value is Comparison {
  return (
    isRecord(value) &&
    typeof value.input === 'string' &&
    isPair(value) &&
    (value.mutation === undefined || isPair(value.mutation))
  );
}

const isPair = (value: unknown) =>
  isRecord(value) && typeof value.expected === 'string' && typeof value.actual === 'string';

const isTried = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length <= MAX_MISSES &&
  new Set(value).size === value.length &&
  value.every((input) => typeof input === 'string');

const isMisses = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) <= MAX_MISSES;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
