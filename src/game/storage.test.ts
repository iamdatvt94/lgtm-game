import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../puzzles/types';
import { currentDaily } from './daily';
import { bug, clean } from './fixtures';
import { puzzlesInEffect } from './queue';
import { loadLog } from './logStorage';
import { balance, INTRO, reduce, type Action, type Shift } from './shift';
import { loadDaily, saveDaily } from './storage';

const idsOf = (list: readonly Puzzle[]) => list.map(({ id }) => id);

const puzzles = [clean('a'), bug('b'), clean('c')];
const proof = { input: '0', expected: '0', actual: '1', mutation: { expected: '0', actual: '1' } };
const shift: Shift = {
  status: 'reviewing',
  number: 3,
  queue: [puzzles[1]!, puzzles[0]!, puzzles[2]!],
  results: [{ decision: 'broken', misses: 1, proof }],
  tried: ['1', '2'],
};

/** A store that starts with `initial` as the daily save. The log has its own key beside it. */
function memory(initial: string | null = null) {
  const values = new Map<string, string>();
  if (initial !== null) values.set('lgtm.daily', initial);
  return () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, next: string) => {
      values.set(key, next);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  });
}

it('restores what it saved', () => {
  const storage = memory();
  saveDaily(shift, puzzles, storage);
  expect(loadDaily(puzzles, storage)).toEqual(shift);
});

it.each<[string, Partial<Shift>]>([
  ['a later shift', { number: 4, results: [], tried: [] }],
  [
    'more decisions',
    { status: 'reviewed', results: [...shift.results, ...shift.results], tried: [] },
  ],
  ['more misses', { tried: ['1', '2', '3'] }],
])('never replaces %s', (_name, further) => {
  const saved = { ...shift, ...further };
  const storage = memory();
  saveDaily(shift, puzzles, storage);
  saveDaily(saved, puzzles, storage);
  saveDaily(shift, puzzles, storage);
  expect(loadDaily(puzzles, storage)).toEqual(saved);
});

it('survives blocked storage', () => {
  const blocked = () => {
    throw new Error('SecurityError');
  };
  expect(() => saveDaily(shift, puzzles, blocked)).not.toThrow();
  expect(loadDaily(puzzles, blocked)).toBeNull();
});

describe('a save from an earlier build', () => {
  const text = JSON.stringify({ ...shift, version: 1, queue: ['b', 'a', 'c'] });
  // Shift 3 was saved while `b` was in effect. Nothing draws `b` from shift 4 on.
  const retired = { ...puzzles[1]!, retired: 4 };
  const later = [clean('new'), puzzles[0]!, retired, puzzles[2]!];

  it('is restored and stays playable when one of its puzzles has been retired', () => {
    expect(idsOf(puzzlesInEffect(later, 10))).not.toContain('b');
    const loaded = loadDaily(later, memory(text));
    expect(loaded).toEqual({ ...shift, queue: [retired, puzzles[0]!, puzzles[2]!] });
    expect(currentDaily(INTRO, loaded, 10)).toBe(loaded);
    expect(balance(loaded!)).toBe(balance(shift));
  });

  it('is restored when its report is finished and names a retired puzzle', () => {
    const approved = { decision: 'approved', misses: 0 } as const;
    const results = [approved, approved, approved];
    const finished: Shift = { ...shift, status: 'finished', results, tried: [] };
    const storage = memory();
    saveDaily(finished, puzzles, storage);
    expect(loadDaily(later, storage)).toMatchObject({ status: 'finished', number: 3 });
    expect(idsOf(loadDaily(later, storage)!.queue)).toEqual(['b', 'a', 'c']);
  });

  it('is not shown, and not erased, when the build lacks one of its puzzles', () => {
    const storage = memory(text);
    const without = [puzzles[0]!, puzzles[2]!];
    expect(loadDaily(without, storage)).toBeNull();
    expect(storage().getItem('lgtm.daily')).toBe(text);
    // A build that has the puzzle again still reads the save.
    expect(loadDaily(puzzles, storage)).toEqual(shift);
  });
});

describe('rejects corrupt data', () => {
  const valid = { ...shift, version: 1, queue: ['b', 'a', 'c'] };
  const approved = { decision: 'approved', misses: 0 };

  it('but accepts the data these cases are derived from', () => {
    expect(loadDaily(puzzles, memory(JSON.stringify(valid)))).toEqual(shift);
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['an array', []],
    ['another version', { ...valid, version: 0 }],
    ['an unknown status', { ...valid, status: 'winning' }],
    ['an unknown puzzle', { ...valid, queue: ['b', 'a', 'gone'] }],
    ['a repeated puzzle', { ...valid, queue: ['b', 'b', 'a'] }],
    ['an empty queue', { ...valid, queue: [], results: [] }],
    ['a number that is not whole', { ...valid, number: 1.5 }],
    ['too many misses', { ...valid, tried: ['1', '2', '3', '4'] }],
    ['a repeated miss', { ...valid, tried: ['1', '1'] }],
    ['a miss that is not text', { ...valid, tried: [1] }],
    ['a fractional miss', { ...valid, results: [{ ...approved, misses: 0.5 }] }],
    ['an unknown decision', { ...valid, results: [{ decision: 'shrugged', misses: 0 }] }],
    [
      'a proof that is not text',
      { ...valid, results: [{ decision: 'broken', misses: 0, proof: {} }] },
    ],
    ['more results than requests', { ...valid, results: Array(4).fill(approved) }],
    ['a review with nothing left to review', { ...valid, results: Array(3).fill(approved) }],
    ['a reveal with nothing decided', { ...valid, status: 'reviewed', results: [], tried: [] }],
    ['an unfinished shift marked finished', { ...valid, status: 'finished' }],
  ])('%s', (_name, data) => {
    expect(loadDaily(puzzles, memory(JSON.stringify(data)))).toBeNull();
  });

  it('text that is not JSON', () => {
    expect(loadDaily(puzzles, memory('{oops'))).toBeNull();
  });
});

describe('a shift from the future', () => {
  const today = 10;
  const queue = shift.queue;
  const play = (number: number, ...actions: Action[]) =>
    actions.reduce(reduce, reduce(INTRO, { type: 'start', number, queue })) as Shift;
  const decide = (type: 'approve' | 'block', puzzleId: string): Action[] => [
    { type, puzzleId },
    { type: 'next', puzzleId },
  ];
  const report = (number: number) =>
    play(number, ...decide('approve', 'b'), ...decide('approve', 'a'), ...decide('approve', 'c'));
  const begun = (number: number) => play(number, ...decide('block', 'b'));
  const logged = (storage: ReturnType<typeof memory>) =>
    (loadLog(storage)?.entries ?? []).map((entry) => `${entry.shift}/${entry.id}:${entry.outcome}`);
  /** What the page shows after a reload. */
  const reloaded = (storage: ReturnType<typeof memory>, now: number) =>
    currentDaily(INTRO, loadDaily(puzzles, storage), now);

  it.each([today + 2, today + 300])(
    "numbered %i is replaced by today's shift 10, after its decisions are logged",
    (number) => {
      const cases = [
        {
          wrong: report(number),
          decisions: ['b:shipped-bug', 'a:shipped-clean', 'c:shipped-clean'],
        },
        { wrong: begun(number), decisions: ['b:blocked'] },
      ];
      for (const { wrong, decisions } of cases) {
        const storage = memory();
        saveDaily(wrong, puzzles, storage, number);
        expect(reloaded(storage, number)).toEqual(wrong);

        saveDaily(play(today), puzzles, storage, today);
        expect(loadDaily(puzzles, storage)).toEqual(play(today));
        saveDaily(begun(today), puzzles, storage, today);
        expect(reloaded(storage, today)).toEqual(begun(today));
        expect(logged(storage)).toEqual([
          `${today}/b:blocked`,
          ...decisions.map((decision) => `${number}/${decision}`),
        ]);
      }
    },
  );

  it.each([today, today + 1])("numbered %i is not replaced by today's shift 10", (number) => {
    for (const kept of [report(number), begun(number)]) {
      const storage = memory();
      saveDaily(kept, puzzles, storage, number);
      saveDaily(play(today), puzzles, storage, today);
      expect(loadDaily(puzzles, storage)).toEqual(kept);
      expect(reloaded(storage, today)).toEqual(kept);
    }
  });

  it('is not erased by a load, and is back when the clock agrees with it', () => {
    const storage = memory();
    saveDaily(begun(300), puzzles, storage, 300);
    const text = storage().getItem('lgtm.daily');
    expect(reloaded(storage, today)).toBe(INTRO);
    expect(storage().getItem('lgtm.daily')).toBe(text);
    expect(reloaded(storage, 299)).toEqual(begun(300));
  });

  it('is not saved, but its decisions are logged', () => {
    const empty = memory();
    saveDaily(report(300), puzzles, empty, today);
    expect(empty().getItem('lgtm.daily')).toBeNull();
    expect(logged(empty)).toEqual([
      '300/b:shipped-bug',
      '300/a:shipped-clean',
      '300/c:shipped-clean',
    ]);

    // A tab that still shows the report of the wrong day saves after another tab started today.
    const storage = memory();
    saveDaily(begun(today), puzzles, storage, today);
    saveDaily(report(300), puzzles, storage, today);
    saveDaily(report(today + 2), puzzles, storage, today);
    expect(loadDaily(puzzles, storage)).toEqual(begun(today));
  });

  it('lets two tabs leave the report of the wrong day', () => {
    const storage = memory();
    const wrong = report(300);
    saveDaily(wrong, puzzles, storage, 300);
    // Both tabs show the report. The clock is set right, and one tab starts today's shift.
    const left = currentDaily(wrong, loadDaily(puzzles, storage), today);
    expect(left).toBe(INTRO);
    const started = reduce(left, { type: 'start', number: today, queue }) as Shift;
    saveDaily(started, puzzles, storage, today);
    // The other tab hears of it, or acts without having heard.
    expect(currentDaily(wrong, loadDaily(puzzles, storage), today)).toEqual(started);
  });

  it('stays in the save when the caller does not say what day it is', () => {
    const storage = memory();
    saveDaily(report(300), puzzles, storage);
    saveDaily(begun(today), puzzles, storage);
    expect(loadDaily(puzzles, storage)).toEqual(report(300));
  });

  it('keeps its place in the log when its real day comes: the first decision wins', () => {
    const storage = memory();
    saveDaily(report(300), puzzles, storage, 300);
    saveDaily(begun(today), puzzles, storage, today);
    // Day 300 has come. The player blocks what the wrong day approved.
    saveDaily(begun(300), puzzles, storage, 300);
    // The report of the wrong day was kept aside and is the save again, so it agrees with the log.
    expect(reloaded(storage, 300)).toEqual(report(300));
    expect(logged(storage)).toEqual([
      `${today}/b:blocked`,
      '300/b:shipped-bug',
      '300/a:shipped-clean',
      '300/c:shipped-clean',
    ]);
  });

  it('keeps its place in the log also when the kept save is gone and the day is played again', () => {
    const storage = memory();
    saveDaily(report(300), puzzles, storage, 300);
    saveDaily(begun(today), puzzles, storage, today);
    storage().removeItem('lgtm.daily.kept');
    saveDaily(begun(300), puzzles, storage, 300);
    expect(reloaded(storage, 300)).toEqual(begun(300));
    expect(logged(storage)).toEqual([
      `${today}/b:blocked`,
      '300/b:shipped-bug',
      '300/a:shipped-clean',
      '300/c:shipped-clean',
    ]);
  });
});

describe('with the day given, days in their order are saved as before', () => {
  const at = (number: number, extra: Partial<Shift> = {}): Shift => ({
    ...shift,
    number,
    ...extra,
  });
  const approved = { decision: 'approved', misses: 0 } as const;
  const done: Partial<Shift> = {
    status: 'finished',
    results: [approved, approved, approved],
    tried: [],
  };

  it('the next day replaces a finished day, and an unfinished one too', () => {
    for (const yesterday of [at(3, done), at(3)]) {
      const storage = memory();
      saveDaily(yesterday, puzzles, storage, 3);
      saveDaily(at(4, { results: [], tried: [] }), puzzles, storage, 4);
      expect(loadDaily(puzzles, storage)).toMatchObject({ number: 4, results: [] });
    }
  });

  it('a save from a past shift is kept, shown and never replaced by an older one', () => {
    const storage = memory();
    saveDaily(shift, puzzles, storage, 3);
    for (const now of [3, 4, 50]) {
      saveDaily(at(2, done), puzzles, storage, now);
      saveDaily(at(3, { tried: ['1'] }), puzzles, storage, now);
      expect(loadDaily(puzzles, storage)).toEqual(shift);
      expect(currentDaily(INTRO, loadDaily(puzzles, storage), now)).toEqual(shift);
    }
  });

  it('gives the same save as without the day', async () => {
    const number = fc.integer({ min: 1, max: 6 });
    const step = fc.constantFrom<Partial<Shift>>(
      {},
      { results: [], tried: [] },
      { tried: ['1'] },
      done,
    );
    const saves = fc.array(fc.tuple(number, step), { maxLength: 6 });
    await fc.assert(
      fc.property(saves, fc.integer({ min: 5, max: 50 }), (list, now) => {
        const [withDay, without] = [memory(), memory()];
        for (const [day, extra] of list) {
          saveDaily(at(day, extra), puzzles, withDay, now);
          saveDaily(at(day, extra), puzzles, without);
        }
        expect(withDay().getItem('lgtm.daily')).toBe(without().getItem('lgtm.daily'));
        expect(loadLog(withDay)?.entries).toEqual(loadLog(without)?.entries);
      }),
    );
  });
});
