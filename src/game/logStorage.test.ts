import { describe, expect, it } from 'vitest';
import { bug, clean } from './fixtures';
import { entriesOf, isSeed, serializeLog, withoutOldestInputs, type LogEntry } from './log';
import { COPY_PREFIX, loadLog, LOG_KEY, openLog, recordDecisions } from './logStorage';
import { balance, INTRO, reduce, type Action, type Shift } from './shift';
import { loadDaily, saveDaily } from './storage';

const DAILY_KEY = 'lgtm.daily';
const puzzles = [bug('a'), clean('b'), bug('c', 60_000), clean('d')];

const day = (number: number | null, ...actions: Action[]) =>
  actions.reduce(reduce, reduce(INTRO, { type: 'start', number, queue: puzzles })) as Shift;
const approve = (puzzleId: string): Action => ({ type: 'approve', puzzleId });
const block = (puzzleId: string): Action => ({ type: 'block', puzzleId });
const next = (puzzleId: string): Action => ({ type: 'next', puzzleId });
const miss = (puzzleId: string, input: string): Action => ({ type: 'miss', puzzleId, input });
const catchIt = (puzzleId: string, input: string): Action => ({
  type: 'break',
  puzzleId,
  proof: { input, expected: '0', actual: '1' },
});
const finished = (number: number) =>
  day(
    number,
    catchIt('a', '0'),
    next('a'),
    approve('b'),
    next('b'),
    approve('c'),
    next('c'),
    miss('d', '1'),
    block('d'),
    next('d'),
  );

/** How the daily save looked before there was a log, and still looks. */
const dailyText = (shift: Shift) =>
  JSON.stringify({ ...shift, version: 1, queue: shift.queue.map(({ id }) => id) });

/** A source of seeds that counts how often it is asked. */
function seeded(seed: number) {
  const counter = { calls: 0 };
  const next = () => {
    counter.calls += 1;
    return seed;
  };
  return Object.assign(next, { counter });
}
const ids = (entries: readonly LogEntry[] = []) =>
  entries.map((entry) => `${entry.shift}/${entry.id}`);

/**
 * One browser with any number of tabs over the same values. A frozen tab stops seeing what the
 * others write, like a tab that read just before they wrote. Its own writes still reach everyone.
 */
function browser(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const writes: string[] = [];
  const tab = () => {
    let view = values;
    const storage = () => ({
      getItem: (key: string) => view.get(key) ?? null,
      setItem: (key: string, value: string) => {
        writes.push(key);
        values.set(key, value);
        view.set(key, value);
      },
    });
    return {
      storage,
      freeze: () => {
        view = new Map(values);
      },
      catchUp: () => {
        view = values;
      },
    };
  };
  const log = () => loadLog(tab().storage);
  const copies = () => [...values.keys()].filter((key) => key.startsWith(COPY_PREFIX)).sort();
  return { values, writes, tab, log, copies };
}

describe('the log', () => {
  it('starts with a seed and the first decision', () => {
    const { tab, log } = browser();
    recordDecisions(day(5, catchIt('a', '0, "x"')), tab().storage, seeded(123));
    expect(log()).toEqual({
      seed: 123,
      entries: [
        { shift: 5, id: 'a', outcome: 'caught', misses: 0, delta: 20_000, input: '0, "x"' },
      ],
    });
  });

  it('is saved as a version, the seed and the entries', () => {
    const { tab, values } = browser();
    recordDecisions(day(5, approve('a')), tab().storage, seeded(7));
    expect(JSON.parse(values.get(LOG_KEY)!)).toEqual({
      version: 1,
      seed: 7,
      entries: [{ shift: 5, id: 'a', outcome: 'shipped-bug', misses: 0, delta: -40_000 }],
    });
  });

  it('creates the seed once and keeps it', () => {
    const { tab, log } = browser();
    const first = seeded(1);
    const second = seeded(2);
    recordDecisions(day(5, approve('a')), tab().storage, first);
    recordDecisions(day(5, approve('a'), next('a'), approve('b')), tab().storage, second);
    recordDecisions(finished(6), tab().storage, second);
    expect(first.counter.calls).toBe(1);
    expect(second.counter.calls).toBe(0);
    expect(log()!.seed).toBe(1);
    expect(log()!.entries).toHaveLength(6);
  });

  it('takes 32 random bits for the seed when none are given', () => {
    const { tab, log } = browser();
    recordDecisions(day(5, approve('a')), tab().storage);
    expect(isSeed(log()!.seed)).toBe(true);
  });

  it.each([2 ** 32, -1, 0.5, Number.NaN])('never saves %d as a seed', (seed) => {
    const { tab, values } = browser();
    recordDecisions(day(5, approve('a')), tab().storage, seeded(seed));
    expect(values.size).toBe(0);
  });

  it('writes only when there is something new', () => {
    const { tab, writes } = browser();
    const shift = day(5, approve('a'), next('a'));
    recordDecisions(shift, tab().storage);
    expect(writes).toEqual([LOG_KEY]);
    recordDecisions(shift, tab().storage);
    recordDecisions(day(5, approve('a')), tab().storage);
    expect(writes).toEqual([LOG_KEY]);
  });

  it('writes nothing before the first decision', () => {
    const { tab, values } = browser();
    recordDecisions(day(5, miss('a', '1')), tab().storage);
    expect(values.size).toBe(0);
    expect(loadLog(tab().storage)).toBeNull();
  });

  it('orders by shift even when an older shift arrives later', () => {
    const { tab, log } = browser();
    recordDecisions(day(6, approve('a')), tab().storage);
    recordDecisions(day(5, approve('a'), next('a'), approve('b')), tab().storage);
    expect(ids(log()!.entries)).toEqual(['5/a', '5/b', '6/a']);
  });
});

describe('two tabs', () => {
  it('each decide another request, and both decisions stay', () => {
    const { tab, log } = browser();
    const [one, other] = [tab(), tab()];
    recordDecisions(day(5, approve('a')), one.storage);
    recordDecisions(day(5, approve('a'), next('a'), block('b')), other.storage);
    recordDecisions(day(5, approve('a')), one.storage);
    expect(log()!.entries).toEqual([
      { shift: 5, id: 'a', outcome: 'shipped-bug', misses: 0, delta: -40_000 },
      { shift: 5, id: 'b', outcome: 'blocked', misses: 0, delta: -10_000 },
    ]);
  });

  it('decide the same request differently, and the first decision wins', () => {
    const { tab, log } = browser();
    const [one, other] = [tab(), tab()];
    recordDecisions(day(5, approve('a')), one.storage);
    recordDecisions(day(5, miss('a', '1'), block('a'), next('a'), approve('b')), other.storage);
    expect(log()!.entries).toEqual([
      { shift: 5, id: 'a', outcome: 'shipped-bug', misses: 0, delta: -40_000 },
      { shift: 5, id: 'b', outcome: 'shipped-clean', misses: 0, delta: 5_000 },
    ]);
  });

  it('never put an input on, or take one off, a decision that is already saved', () => {
    const { tab, log } = browser();
    const [one, other] = [tab(), tab()];
    recordDecisions(day(5, block('a')), one.storage);
    recordDecisions(day(5, catchIt('a', '0')), other.storage);
    expect(log()!.entries).toEqual([
      { shift: 5, id: 'a', outcome: 'blocked', misses: 0, delta: -10_000 },
    ]);

    recordDecisions(day(6, catchIt('a', '0')), one.storage);
    recordDecisions(day(6, catchIt('a', '1, 2')), other.storage);
    recordDecisions(day(6, block('a')), other.storage);
    expect(log()!.entries[1]).toEqual({
      shift: 6,
      id: 'a',
      outcome: 'caught',
      misses: 0,
      delta: 20_000,
      input: '0',
    });
  });

  it('lose nothing when the tab that is further along read before the other wrote', () => {
    const { tab, log } = browser();
    const [one, other] = [tab(), tab()];
    recordDecisions(day(5, approve('a')), one.storage);
    // The other tab is on the second request, so it holds the first decision too.
    other.freeze();
    recordDecisions(day(5, approve('a'), next('a')), one.storage);
    recordDecisions(day(5, approve('a'), next('a'), approve('b')), other.storage);
    expect(ids(log()!.entries)).toEqual(['5/a', '5/b']);
  });

  it('that both read an empty log and both write end with one decision for the request', () => {
    const { tab, log } = browser();
    const [one, other] = [tab(), tab()];
    one.freeze();
    other.freeze();
    recordDecisions(day(5, approve('a')), one.storage, seeded(1));
    recordDecisions(day(5, block('a')), other.storage, seeded(2));
    // No tab saw the other, so the write that landed last stands. From here on it is the first.
    const landed = { shift: 5, id: 'a', outcome: 'blocked', misses: 0, delta: -10_000 };
    expect(log()).toEqual({ seed: 2, entries: [landed] });

    one.catchUp();
    other.catchUp();
    recordDecisions(day(5, approve('a')), one.storage, seeded(1));
    expect(log()).toEqual({ seed: 2, entries: [landed] });
    expect(loadLog(one.storage)).toEqual(loadLog(other.storage));
  });

  // Built by hand to show the repair. The game gives no such pair of tabs: a tab that decides
  // today's request has itself loaded, and so logged, yesterday's shift before.
  it('get back a decision that a write from an old read removed, at the next save or load', () => {
    const { tab, log, values } = browser({ [DAILY_KEY]: dailyText(finished(4)) });
    const [one, other] = [tab(), tab()];
    const today = day(5, approve('a'));
    one.freeze();
    other.freeze();
    recordDecisions(today, one.storage);
    loadDaily(puzzles, other.storage);
    // The other tab added yesterday to the empty log it had read, and so removed today's decision.
    expect(ids(log()!.entries)).toEqual(['4/a', '4/b', '4/c', '4/d']);

    one.catchUp();
    other.catchUp();
    const copy = new Map(values);
    saveDaily(day(5, approve('a'), next('a')), puzzles, 5, one.storage);
    expect(ids(log()!.entries)).toEqual(['4/a', '4/b', '4/c', '4/d', '5/a']);

    // Or, instead of that save: any tab loads the daily shift that holds the decision.
    const again = browser(Object.fromEntries(copy));
    again.values.set(DAILY_KEY, dailyText(today));
    loadDaily(puzzles, again.tab().storage);
    expect(ids(again.log()!.entries)).toEqual(['4/a', '4/b', '4/c', '4/d', '5/a']);
  });

  it('repair the log when the other tab’s write lands right after their own', () => {
    const { values, log } = browser();
    const theirs = serializeLog({ seed: 2, entries: entriesOf(finished(4)) });
    let pending = true;
    const storage = () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
        if (key !== LOG_KEY || !pending) return;
        pending = false;
        values.set(LOG_KEY, theirs);
      },
    });
    recordDecisions(day(5, approve('a')), storage, seeded(1));
    expect(ids(log()!.entries)).toEqual(['4/a', '4/b', '4/c', '4/d', '5/a']);
    expect(log()!.seed).toBe(2);
  });

  it('that both find no seed end with the same one', () => {
    const { tab } = browser();
    const [one, other] = [tab(), tab()];
    const second = seeded(2);
    recordDecisions(day(5, approve('a')), one.storage, seeded(1));
    recordDecisions(day(5, approve('a'), next('a'), approve('b')), other.storage, second);
    expect(second.counter.calls).toBe(0);
    expect(loadLog(one.storage)!.seed).toBe(1);
    expect(loadLog(other.storage)!.seed).toBe(1);
  });
});

describe('a save that cannot be read', () => {
  const copy = (number: number) => `${COPY_PREFIX}${number}`;

  it('is copied aside before a new log starts', () => {
    const { tab, values, log, copies } = browser({ [LOG_KEY]: '{oops' });
    expect(log()).toBeNull();
    recordDecisions(day(5, approve('a')), tab().storage, seeded(9));
    expect(values.get(copy(1))).toBe('{oops');
    expect(copies()).toEqual([copy(1)]);
    expect(log()).toMatchObject({ seed: 9, entries: [{ shift: 5, id: 'a' }] });
  });

  it('is not copied until something has to be written', () => {
    const { tab, values, writes } = browser({ [LOG_KEY]: '{oops' });
    loadLog(tab().storage);
    recordDecisions(day(5, miss('a', '1')), tab().storage);
    expect(writes).toEqual([]);
    expect(values.get(LOG_KEY)).toBe('{oops');
  });

  it('never replaces an earlier copy', () => {
    const { tab, values, copies } = browser({ [LOG_KEY]: '{oops' });
    recordDecisions(day(5, approve('a')), tab().storage);
    values.set(LOG_KEY, '[1, 2]');
    recordDecisions(day(5, approve('a')), tab().storage);
    values.set(LOG_KEY, 'still not a log');
    recordDecisions(day(5, approve('a')), tab().storage);
    expect(copies()).toEqual([copy(1), copy(2), copy(3)]);
    expect(copies().map((key) => values.get(key))).toEqual(['{oops', '[1, 2]', 'still not a log']);
  });

  it('is copied once, however often the same text comes back', () => {
    const { tab, values, copies } = browser({ [LOG_KEY]: '{oops' });
    recordDecisions(day(5, approve('a')), tab().storage);
    values.set(LOG_KEY, '{oops');
    recordDecisions(day(5, approve('a')), tab().storage);
    expect(copies()).toEqual([copy(1)]);
  });

  it('keeps the entries that are right, and the whole text aside', () => {
    const good = entriesOf(finished(4));
    const text = JSON.stringify({
      version: 1,
      seed: 77,
      entries: [good[0], { ...good[1], outcome: 'won' }, good[2], 'junk', good[3]],
    });
    const { tab, values, log, copies } = browser({ [LOG_KEY]: text });
    expect(ids(log()!.entries)).toEqual(['4/a', '4/c', '4/d']);

    recordDecisions(day(5, approve('a')), tab().storage);
    expect(values.get(copy(1))).toBe(text);
    expect(log()!.seed).toBe(77);
    expect(ids(log()!.entries)).toEqual(['4/a', '4/c', '4/d', '5/a']);

    recordDecisions(day(5, approve('a'), next('a'), approve('b')), tab().storage);
    expect(copies()).toEqual([copy(1)]);
  });

  it('keeps the entries and makes a new seed when only the seed is wrong', () => {
    const text = JSON.stringify({ version: 1, seed: 'acme', entries: entriesOf(finished(4)) });
    const { tab, values, log } = browser({ [LOG_KEY]: text });
    expect(log()).toBeNull();
    recordDecisions(day(5, approve('a')), tab().storage, seeded(31));
    expect(values.get(copy(1))).toBe(text);
    expect(log()!.seed).toBe(31);
    expect(ids(log()!.entries)).toEqual(['4/a', '4/b', '4/c', '4/d', '5/a']);
  });

  it('keeps a copy when an input in it is not allowed, and drops only that input', () => {
    const [caught, ...rest] = entriesOf(finished(4));
    const text = JSON.stringify({
      version: 1,
      seed: 5,
      entries: [{ ...caught, input: 'line\nbreak' }, ...rest],
    });
    const { tab, values, log } = browser({ [LOG_KEY]: text });
    recordDecisions(day(5, approve('a')), tab().storage);
    expect(values.get(copy(1))).toBe(text);
    expect(log()!.entries[0]).toEqual({
      shift: 4,
      id: 'a',
      outcome: 'caught',
      misses: 0,
      delta: 20_000,
    });
    expect(log()!.entries).toHaveLength(5);
  });

  it('makes no copy of a log that this version wrote', () => {
    const { tab, copies } = browser();
    recordDecisions(finished(4), tab().storage);
    recordDecisions(day(5, catchIt('a', '0'), next('a'), approve('b')), tab().storage);
    recordDecisions(finished(5), tab().storage);
    expect(copies()).toEqual([]);
  });

  it('is left as it is when the copy cannot be made', () => {
    const { values } = browser({ [LOG_KEY]: '{oops' });
    const storage = () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (key.startsWith(COPY_PREFIX)) throw new DOMException('full', 'QuotaExceededError');
        values.set(key, value);
      },
    });
    expect(() => recordDecisions(day(5, approve('a')), storage)).not.toThrow();
    expect([...values]).toEqual([[LOG_KEY, '{oops']]);
  });

  it('is left as it is when the copy does not hold', () => {
    const { values } = browser({ [LOG_KEY]: '{oops' });
    const storage = () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (!key.startsWith(COPY_PREFIX)) values.set(key, value);
      },
    });
    recordDecisions(day(5, approve('a')), storage);
    expect([...values]).toEqual([[LOG_KEY, '{oops']]);
  });

  it('is left as it is when every place for a copy is taken', () => {
    const taken = Object.fromEntries(
      Array.from({ length: 100 }, (_, index) => [copy(index + 1), `copy ${index + 1}`]),
    );
    const { tab, values, writes } = browser({ ...taken, [LOG_KEY]: '{oops' });
    recordDecisions(day(5, approve('a')), tab().storage);
    expect(writes).toEqual([]);
    expect(values.get(LOG_KEY)).toBe('{oops');
    expect(values.get(copy(1))).toBe('copy 1');
  });
});

describe('a save from a newer version', () => {
  const newer = JSON.stringify({ version: 2, seed: 5, entries: [], company: { floors: 3 } });

  it('is never written to, and the player can go on', () => {
    const { tab, values, writes, copies } = browser({ [LOG_KEY]: newer });
    expect(loadLog(tab().storage)).toBeNull();
    recordDecisions(finished(5), tab().storage);
    expect(writes).toEqual([]);

    const shift = day(6, approve('a'));
    saveDaily(shift, puzzles, 6, tab().storage);
    expect(writes).toEqual([DAILY_KEY]);
    expect(values.get(LOG_KEY)).toBe(newer);
    expect(copies()).toEqual([]);
    expect(loadDaily(puzzles, tab().storage)).toEqual(shift);
  });
});

describe('storage that fails', () => {
  const failing = (fail: 'open' | 'getItem' | 'setItem') => () => {
    if (fail === 'open') throw new Error('SecurityError');
    return {
      getItem: () => {
        if (fail === 'getItem') throw new Error('SecurityError');
        return null;
      },
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
    };
  };

  it.each(['open', 'getItem', 'setItem'] as const)('never throws from %s', (fail) => {
    const storage = failing(fail);
    expect(() => recordDecisions(finished(5), storage)).not.toThrow();
    expect(() => saveDaily(finished(5), puzzles, 5, storage)).not.toThrow();
    expect(loadLog(storage)).toBeNull();
    expect(loadDaily(puzzles, storage)).toBeNull();
  });

  /** Holds a log of at most `room` characters. */
  function small(room: number, initial: string | null = null) {
    const values = new Map<string, string>();
    if (initial !== null) values.set(LOG_KEY, initial);
    const storage = () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (value.length > room) throw new DOMException('full', 'QuotaExceededError');
        values.set(key, value);
      },
    });
    return { values, storage };
  }

  const caughtOn = (number: number) => day(number, catchIt('a', `${number}, "${'x'.repeat(90)}"`));
  const sixDays = [1, 2, 3, 4, 5, 6].flatMap((number) => entriesOf(caughtOn(number)));
  const before = serializeLog({ seed: 8, entries: sixDays });
  const inputsOf = (entries: readonly LogEntry[]) => entries.map((entry) => entry.input?.length);

  it('drops inputs, oldest first, and never a decision', () => {
    // Room for what was there, but not for one more decision with its input.
    const { storage } = small(before.length + 20, before);
    recordDecisions(caughtOn(7), storage);
    const { seed, entries } = loadLog(storage)!;
    expect(seed).toBe(8);
    expect(ids(entries)).toEqual(['1/a', '2/a', '3/a', '4/a', '5/a', '6/a', '7/a']);
    expect(inputsOf(entries)).toEqual([undefined, undefined, 95, 95, 95, 95, 95]);
    expect(entries.slice(2)).toEqual([...sixDays.slice(2), ...entriesOf(caughtOn(7))]);
  });

  it('drops more inputs when a few are not enough', () => {
    const { storage } = small(before.length - 200, before);
    recordDecisions(caughtOn(7), storage);
    const { entries } = loadLog(storage)!;
    expect(ids(entries)).toHaveLength(7);
    expect(inputsOf(entries)).toEqual([undefined, undefined, undefined, undefined, 95, 95, 95]);
  });

  it('keeps every decision when no input fits at all', () => {
    const all = [...sixDays, ...entriesOf(caughtOn(7))];
    const bare = serializeLog({ seed: 8, entries: withoutOldestInputs(all, all.length) });
    const { storage } = small(bare.length, before);
    recordDecisions(caughtOn(7), storage);
    const { entries } = loadLog(storage)!;
    expect(ids(entries)).toEqual(['1/a', '2/a', '3/a', '4/a', '5/a', '6/a', '7/a']);
    expect(inputsOf(entries)).toEqual(Array(7).fill(undefined));
  });

  it('does not bring a dropped input back', () => {
    const { storage, values } = small(before.length + 20, before);
    recordDecisions(caughtOn(7), storage);
    const after = values.get(LOG_KEY);
    recordDecisions(caughtOn(1), storage);
    recordDecisions(caughtOn(7), storage);
    expect(values.get(LOG_KEY)).toBe(after);
  });

  it('writes nothing, and loses nothing, when even the decisions do not fit', () => {
    const { storage, values } = small(50, before);
    expect(() => recordDecisions(finished(7), storage)).not.toThrow();
    expect(values.get(LOG_KEY)).toBe(before);
  });

  it('adds the decision at a later save, once there is room', () => {
    const values = new Map<string, string>();
    let full = true;
    const storage = () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (full) throw new DOMException('full', 'QuotaExceededError');
        values.set(key, value);
      },
    });
    saveDaily(day(5, approve('a')), puzzles, 5, storage);
    expect(loadLog(storage)).toBeNull();
    full = false;
    saveDaily(day(5, approve('a'), next('a')), puzzles, 5, storage);
    expect(ids(loadLog(storage)!.entries)).toEqual(['5/a']);
  });
});

describe('the daily shift', () => {
  it('logs every decision as it is saved', () => {
    const { tab, log } = browser();
    const actions = [catchIt('a', '0'), next('a'), miss('b', '1'), approve('b'), next('b')];
    let state = day(5);
    for (const action of actions) {
      state = reduce(state, action) as Shift;
      saveDaily(state, puzzles, 5, tab().storage);
    }
    expect(log()!.entries).toEqual([
      { shift: 5, id: 'a', outcome: 'caught', misses: 0, delta: 20_000, input: '0' },
      { shift: 5, id: 'b', outcome: 'shipped-clean', misses: 1, delta: 3_000 },
    ]);
  });

  it('keeps the previous day when the next day replaces the daily save', () => {
    const { tab, log, values } = browser();
    const [one, other] = [tab(), tab()];
    saveDaily(finished(5), puzzles, 5, one.storage);
    const first = values.get(LOG_KEY);

    saveDaily(day(6), puzzles, 6, other.storage);
    expect(values.get(LOG_KEY)).toBe(first);
    saveDaily(day(6, approve('a')), puzzles, 6, other.storage);
    expect(loadDaily(puzzles, one.storage)!.number).toBe(6);
    expect(ids(log()!.entries)).toEqual(['5/a', '5/b', '5/c', '5/d', '6/a']);
  });

  it('puts a removed log back from the daily save, at the next save', () => {
    const { tab, log, values } = browser();
    saveDaily(day(5, approve('a'), next('a'), approve('b')), puzzles, 5, tab().storage);
    values.delete(LOG_KEY);
    saveDaily(day(5, approve('a')), puzzles, 5, tab().storage);
    expect(ids(log()!.entries)).toEqual(['5/a', '5/b']);
    expect(loadDaily(puzzles, tab().storage)!.results).toHaveLength(2);
  });
});

describe('a daily save from before there was a log', () => {
  const yesterday = finished(4);

  it('is added to the log when it is loaded, with what it did to the balance', () => {
    const { tab, log, values } = browser({ [DAILY_KEY]: dailyText(yesterday) });
    expect(loadDaily(puzzles, tab().storage)).toEqual(yesterday);
    expect(log()!.entries).toEqual([
      { shift: 4, id: 'a', outcome: 'caught', misses: 0, delta: 20_000, input: '0' },
      { shift: 4, id: 'b', outcome: 'shipped-clean', misses: 0, delta: 5_000 },
      { shift: 4, id: 'c', outcome: 'shipped-bug', misses: 0, delta: -60_000 },
      { shift: 4, id: 'd', outcome: 'blocked', misses: 1, delta: -12_000 },
    ]);
    const total = log()!.entries.reduce((sum, entry) => sum + entry.delta, 0);
    expect(250_000 + total).toBe(balance(yesterday));
    expect(values.get(DAILY_KEY)).toBe(dailyText(yesterday));
  });

  it('is logged before the new day replaces it, even without a load first', () => {
    const { tab, log } = browser({ [DAILY_KEY]: dailyText(yesterday) });
    saveDaily(day(9, approve('a')), puzzles, 9, tab().storage);
    expect(loadDaily(puzzles, tab().storage)!.number).toBe(9);
    expect(ids(log()!.entries)).toEqual(['4/a', '4/b', '4/c', '4/d', '9/a']);
  });

  it('is logged whatever day it is from, finished or not', () => {
    const unfinished = day(2, approve('a'), next('a'), miss('b', '1'));
    const { tab, log } = browser({ [DAILY_KEY]: dailyText(unfinished) });
    loadDaily(puzzles, tab().storage);
    expect(log()!.entries).toEqual([
      { shift: 2, id: 'a', outcome: 'shipped-bug', misses: 0, delta: -40_000 },
    ]);
  });

  it('is logged once, however often it is loaded', () => {
    const { tab, writes } = browser({ [DAILY_KEY]: dailyText(yesterday) });
    for (let load = 0; load < 3; load++) loadDaily(puzzles, tab().storage);
    expect(writes).toEqual([LOG_KEY]);
  });

  it('adds nothing when it cannot be trusted', () => {
    const { tab, values } = browser({
      [DAILY_KEY]: dailyText({ ...yesterday, status: 'reviewing' }),
    });
    expect(loadDaily(puzzles, tab().storage)).toBeNull();
    expect(values.has(LOG_KEY)).toBe(false);
  });
});

describe('practice', () => {
  const practice = day(null, catchIt('a', '0'), next('a'), approve('b'), next('b'), block('c'));

  it('is never logged', () => {
    const { tab, values } = browser();
    expect(practice.results).toHaveLength(3);
    recordDecisions(practice, tab().storage);
    saveDaily(practice, puzzles, 5, tab().storage);
    expect(values.has(LOG_KEY)).toBe(false);
    expect(loadLog(tab().storage)).toBeNull();
  });

  it('leaves the log of the daily shift as it was', () => {
    const { tab, values } = browser();
    saveDaily(finished(5), puzzles, 5, tab().storage);
    const before = values.get(LOG_KEY);
    recordDecisions(practice, tab().storage);
    saveDaily(practice, puzzles, 5, tab().storage);
    loadDaily(puzzles, tab().storage);
    expect(values.get(LOG_KEY)).toBe(before);
  });
});

describe('openLog', () => {
  it('creates one company, and finds the same one again', () => {
    const { storage } = browser().tab();
    expect(openLog(storage, () => 7)).toEqual({ seed: 7, entries: [] });
    expect(openLog(storage, () => 8)).toEqual({ seed: 7, entries: [] });
    recordDecisions(finished(3), storage, () => 9);
    const log = openLog(storage, () => 10);
    expect(log.seed).toBe(7);
    expect(log.entries).toHaveLength(4);
  });

  it('still gives a company when storage is blocked', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    expect(openLog(blocked, () => 7)).toEqual({ seed: 7, entries: [] });
  });

  it('keeps a save it cannot read aside, and leaves a newer one alone', () => {
    const damaged = browser({ [LOG_KEY]: '{oops' }).tab().storage;
    expect(openLog(damaged, () => 7).seed).toBe(7);
    expect(damaged().getItem(`${COPY_PREFIX}1`)).toBe('{oops');

    const text = JSON.stringify({ version: 2, seed: 3, entries: [] });
    const newer = browser({ [LOG_KEY]: text }).tab().storage;
    expect(openLog(newer, () => 7).seed).toBe(7);
    expect(newer().getItem(LOG_KEY)).toBe(text);
  });
});
