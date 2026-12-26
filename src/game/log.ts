import type { Puzzle } from '../puzzles/types';
import { totalChange, type Result, type Shift } from './shift';
import { isPlainText } from './text';

/**
 * The log of daily decisions: pure rules, no storage. `logStorage.ts` reads and writes it.
 *
 * This version drops every field it does not know. So a change to the saved format, even an added
 * optional field, needs a new version number. Older code then leaves the save alone.
 */
export const LOG_VERSION = 1;
export const MAX_INPUT_LENGTH = 200;

// Limits of the saved format, not of the game. They are wider than today's rules, because the rules
// can change and an entry written under the old ones must still be read.
const MAX_ID_LENGTH = 100;
const MAX_SAVED_MISSES = 99;
const MAX_DELTA = 1_000_000_000;
const MAX_SEED = 0xffff_ffff;

const OUTCOMES = ['caught', 'shipped-clean', 'shipped-bug', 'blocked'] as const;
export type DecisionOutcome = (typeof OUTCOMES)[number];

/** One daily decision. `shift` and `id` together identify it, because puzzles repeat. */
export interface LogEntry {
  shift: number;
  /** Puzzle id. It may name a puzzle that this build does not have. */
  id: string;
  outcome: DecisionOutcome;
  misses: number;
  /** Everything the pull request did to the balance, misses included, under the rules of its day. */
  delta: number;
  /** The input that caught the bug, in the judge's canonical form. Text to show, never code. */
  input?: string;
}

export interface DecisionLog {
  /** Random, 32 bits, created once. It shapes the company and nothing else. */
  seed: number;
  /** Ordered by shift, then by position in that day's queue. */
  entries: readonly LogEntry[];
}

/**
 * What a saved value holds. `newer` was written by a later version and must not be touched.
 * `read` keeps whatever passed every check: `seed` is `null` when the save had no usable one, and a
 * save that made no sense at all is `read` with nothing in it.
 */
export type SavedLog =
  | { state: 'none' | 'newer' }
  | { state: 'read'; seed: number | null; entries: readonly LogEntry[] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isWhole = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;

export const isSeed = (value: unknown): value is number => isWhole(value, 0, MAX_SEED);

const isOutcome = (value: unknown): value is DecisionOutcome =>
  OUTCOMES.some((outcome) => outcome === value);

/**
 * Checks every field and copies the known ones. Returns `null` when a required field is wrong.
 * A wrong `input` is left out and the entry is kept. An `input` that is kept is never changed.
 */
export function readEntry(value: unknown): LogEntry | null {
  if (!isRecord(value)) return null;
  const { shift, id, outcome, misses, delta, input } = value;
  if (!isWhole(shift, 1, Number.MAX_SAFE_INTEGER)) return null;
  if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID_LENGTH) return null;
  if (!isOutcome(outcome) || !isWhole(misses, 0, MAX_SAVED_MISSES)) return null;
  if (!isWhole(delta, -MAX_DELTA, MAX_DELTA)) return null;
  const entry: LogEntry = { shift, id, outcome, misses, delta };
  return outcome === 'caught' && isPlainText(input, MAX_INPUT_LENGTH) ? { ...entry, input } : entry;
}

export function parseLog(text: string | null): SavedLog {
  if (text === null) return { state: 'none' };
  const unreadable: SavedLog = { state: 'read', seed: null, entries: [] };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return unreadable;
  }
  if (!isRecord(data)) return unreadable;
  const { version, seed, entries } = data;
  if (!isWhole(version, 1, Number.MAX_SAFE_INTEGER)) return unreadable;
  if (version > LOG_VERSION) return { state: 'newer' };
  if (!Array.isArray(entries)) return unreadable;
  const valid = entries.flatMap((value) => readEntry(value) ?? []);
  return { state: 'read', seed: isSeed(seed) ? seed : null, entries: mergeEntries([], valid) };
}

export const serializeLog = ({ seed, entries }: DecisionLog): string =>
  JSON.stringify({ version: LOG_VERSION, seed, entries });

function outcomeOf(puzzle: Puzzle, result: Result): DecisionOutcome {
  if (result.decision === 'broken') return 'caught';
  if (result.decision === 'blocked') return 'blocked';
  return puzzle.verdict === 'bug' ? 'shipped-bug' : 'shipped-clean';
}

/**
 * The decisions of a daily shift, from the first pull request of its queue onwards. A practice shift
 * has no number and gives none. Nothing is returned that `readEntry` would refuse.
 */
export function entriesOf({ number, queue, results }: Shift): LogEntry[] {
  return results.flatMap((result, index) => {
    const puzzle = queue[index]!;
    const entry = readEntry({
      shift: number,
      id: puzzle.id,
      outcome: outcomeOf(puzzle, result),
      misses: result.misses,
      delta: totalChange(puzzle, result),
      input: result.decision === 'broken' ? result.proof.input : undefined,
    });
    return entry ?? [];
  });
}

/** Groups by shift and keeps only the first entry for each `shift` and `id`. */
function byShift(entries: readonly LogEntry[]): Map<number, LogEntry[]> {
  const days = new Map<number, LogEntry[]>();
  const seen = new Set<string>();
  for (const entry of entries) {
    const key = `${entry.shift}/${entry.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const day = days.get(entry.shift);
    if (day) day.push(entry);
    else days.set(entry.shift, [entry]);
  }
  return days;
}

/**
 * Adds `decided` to `saved`. The first decision for a `shift` and `id` wins whole: a saved entry is
 * never replaced and never gains or loses a field.
 *
 * The log does not store positions. `decided` must therefore list each of its shifts from the start
 * of that day's queue, as `entriesOf` does. Its entries come first in their shift, in their own
 * order, and saved entries that it does not have follow: they were decided further down the queue.
 */
export function mergeEntries(saved: readonly LogEntry[], decided: readonly LogEntry[]): LogEntry[] {
  const days = byShift(saved);
  for (const [shift, queue] of byShift(decided)) {
    const day = days.get(shift) ?? [];
    const first = new Map(day.map((entry) => [entry.id, entry]));
    const decidedIds = new Set(queue.map((entry) => entry.id));
    days.set(shift, [
      ...queue.map((entry) => first.get(entry.id) ?? entry),
      ...day.filter((entry) => !decidedIds.has(entry.id)),
    ]);
  }
  return [...days.keys()].sort((a, b) => a - b).flatMap((shift) => days.get(shift)!);
}

/** Removes `input` from the `count` oldest entries that have one. No decision is removed. */
export function withoutOldestInputs(entries: readonly LogEntry[], count: number): LogEntry[] {
  let left = count;
  return entries.map((entry) => {
    if (entry.input === undefined || left <= 0) return entry;
    left -= 1;
    const { shift, id, outcome, misses, delta } = entry;
    return { shift, id, outcome, misses, delta };
  });
}
