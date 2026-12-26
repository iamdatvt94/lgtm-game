import {
  entriesOf,
  isSeed,
  mergeEntries,
  parseLog,
  serializeLog,
  withoutOldestInputs,
  type DecisionLog,
  type LogEntry,
} from './log';
import type { Shift } from './shift';

export const LOG_KEY = 'lgtm.log';
/** A save that could not be read in full is kept under this prefix and a number, from 1 up. */
export const COPY_PREFIX = `${LOG_KEY}.unreadable.`;
const MAX_COPIES = 100;
/** One write, one look at what the write left behind, and one repair if another tab got between. */
const ATTEMPTS = 3;

/** Accessing localStorage can itself throw, so callers pass a getter. */
export type GetStorage = () => Pick<Storage, 'getItem' | 'setItem'>;
type Store = ReturnType<GetStorage>;

/** The only randomness in the game. It never reaches the daily order or a verdict. */
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

/** The saved log, or `null` when there is none that this version can read. Never writes. */
export function loadLog(storage: GetStorage = () => localStorage): DecisionLog | null {
  try {
    const saved = parseLog(storage().getItem(LOG_KEY));
    if (saved.state !== 'read' || saved.seed === null) return null;
    return { seed: saved.seed, entries: saved.entries };
  } catch {
    return null;
  }
}

/**
 * Adds the decisions of a daily shift to the saved log. Never throws.
 *
 * The log is read again before every write and the saved entries win, so a decision that another
 * tab saved first is kept as it is. After the write the log is read once more: a tab that wrote in
 * between is merged in, and the seed that ended up in storage is the one that stays.
 */
export function recordDecisions(
  shift: Shift,
  storage: GetStorage = () => localStorage,
  newSeed: () => number = randomSeed,
): void {
  const decided = entriesOf(shift);
  if (decided.length > 0) update(decided, storage, newSeed);
}

/**
 * The saved log. The first call on a device creates one with no decisions, so that a new player's
 * company is theirs before the first decision and is still there after a reload. When storage is
 * blocked, or holds a log from a newer version, the company lasts until the page closes.
 */
export function openLog(
  storage: GetStorage = () => localStorage,
  newSeed: () => number = randomSeed,
): DecisionLog {
  update([], storage, newSeed);
  return loadLog(storage) ?? { seed: newSeed(), entries: [] };
}

function update(decided: readonly LogEntry[], storage: GetStorage, newSeed: () => number): void {
  try {
    const store = storage();
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const text = store.getItem(LOG_KEY);
      const saved = parseLog(text);
      if (saved.state === 'newer') return;
      const before = saved.state === 'read' ? saved : { seed: null, entries: [] };
      const entries = mergeEntries(before.entries, decided);
      if (before.seed !== null && isSame(entries, before.entries)) return;

      // Writing replaces the saved text. Unless that text is exactly what this version writes for
      // what it understood, something in it would be lost, so it is kept aside first.
      const understood =
        before.seed !== null &&
        serializeLog({ seed: before.seed, entries: before.entries }) === text;
      if (text !== null && !understood && !copyAside(store, text)) return;

      const seed = before.seed ?? newSeed();
      if (!isSeed(seed) || !write(store, seed, entries)) return;
    }
  } catch {
    // Blocked or full storage costs the log this decision for now. The next save or load of the
    // daily shift adds it again.
  }
}

const isSame = (a: readonly LogEntry[], b: readonly LogEntry[]) =>
  a.length === b.length && a.every((entry, index) => entry === b[index]);

/** Keeps `text` under a key that holds nothing yet. An earlier copy is never replaced. */
function copyAside(store: Store, text: string): boolean {
  for (let number = 1; number <= MAX_COPIES; number++) {
    const key = `${COPY_PREFIX}${number}`;
    const copy = store.getItem(key);
    if (copy === text) return true;
    if (copy !== null) continue;
    store.setItem(key, text);
    return store.getItem(key) === text;
  }
  return false;
}

/** When storage is full, inputs go, oldest first and twice as many each time. A decision never goes. */
function write(store: Store, seed: number, entries: readonly LogEntry[]): boolean {
  const inputs = entries.filter((entry) => entry.input !== undefined).length;
  let dropped = 0;
  for (;;) {
    try {
      const lighter = withoutOldestInputs(entries, dropped);
      store.setItem(LOG_KEY, serializeLog({ seed, entries: lighter }));
      return true;
    } catch {
      if (dropped >= inputs) return false;
      dropped = Math.min(inputs, Math.max(1, dropped * 2));
    }
  }
}
