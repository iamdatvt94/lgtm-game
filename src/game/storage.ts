import type { Puzzle } from '../puzzles/types';
import type { Comparison } from './comparison';
import { MAX_MISSES, SHIFT_LENGTH } from './rules';
import { isAhead, isFromFuture } from './daily';
import { recordDecisions, type GetStorage } from './logStorage';
import { isLastReview, type Result, type Shift } from './shift';

const KEY = 'lgtm.daily';
const VERSION = 1;

/**
 * Saves `shift` unless another tab already saved a later shift or more progress. Its decisions go
 * to the log first, and so do those of the save it may replace, because `loadDaily` logs them.
 *
 * `today` is the number of today's shift. With it, a shift from the future is treated as absent: it
 * is not saved, and a save that holds one is replaced like no save at all. That save is not erased
 * and not copied aside: it stays until a real shift takes its place, and the log has its decisions
 * by then. Without `today` this rule is off, so the page must pass it to get over a wrong clock.
 */
export function saveDaily(
  shift: Shift,
  puzzles: readonly Puzzle[],
  storage: GetStorage = () => localStorage,
  today?: number,
): void {
  const saved = loadDaily(puzzles, storage);
  recordDecisions(shift, storage);
  const absent = (daily: Shift) => today !== undefined && isFromFuture(daily, today);
  if (absent(shift)) return;
  if (saved && !absent(saved) && !isAhead(shift, saved)) return;
  const queue = shift.queue.map(({ id }) => id);
  try {
    storage().setItem(KEY, JSON.stringify({ ...shift, version: VERSION, queue }));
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
  let saved: Shift | null;
  try {
    saved = parse(JSON.parse(storage().getItem(KEY) ?? 'null'), puzzles);
  } catch {
    return null;
  }
  if (saved) recordDecisions(saved, storage);
  return saved;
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
