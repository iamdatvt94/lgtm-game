import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../puzzles/types';
import { currentDaily } from './daily';
import { bug, clean } from './fixtures';
import { puzzlesInEffect } from './queue';
import { balance, INTRO, type Shift } from './shift';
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
