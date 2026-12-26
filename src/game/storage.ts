import type { Puzzle } from '../puzzles/types';
import type { Comparison } from './comparison';
import { MAX_MISSES, SHIFT_LENGTH } from './rules';
import { INTRO, isLastReview, type GameState, type Result, type Shift } from './shift';

const KEY = 'lgtm.daily';
const VERSION = 1;

/** Accessing localStorage can itself throw, so callers pass a getter. */
type GetStorage = () => Pick<Storage, 'getItem' | 'setItem'>;

export function saveDaily(shift: Shift, storage: GetStorage = () => localStorage): void {
  const queue = shift.queue.map(({ id }) => id);
  try {
    storage().setItem(KEY, JSON.stringify({ ...shift, version: VERSION, queue }));
  } catch {
    // Blocked or full storage only costs the player their progress on reload.
  }
}

/** Returns the saved shift for `number`, or the intro when there is none that can be trusted. */
export function loadDaily(
  puzzles: readonly Puzzle[],
  number: number,
  storage: GetStorage = () => localStorage,
): GameState {
  try {
    return parse(JSON.parse(storage().getItem(KEY) ?? 'null'), puzzles, number) ?? INTRO;
  } catch {
    return INTRO;
  }
}

function parse(data: unknown, puzzles: readonly Puzzle[], number: number): Shift | null {
  if (!isRecord(data) || data.version !== VERSION || data.number !== number) return null;
  const { status, misses, results } = data;
  if (status !== 'reviewing' && status !== 'reviewed' && status !== 'finished') return null;
  if (!isMisses(misses) || !Array.isArray(results) || !results.every(isResult)) return null;

  const queue = parseQueue(data.queue, puzzles);
  if (!queue || results.length > queue.length) return null;

  const shift: Shift = { status, number, queue, results, misses };
  const consistent = {
    reviewing: !isLastReview(shift),
    reviewed: results.length > 0 && misses === 0,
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

const isMisses = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) <= MAX_MISSES;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
