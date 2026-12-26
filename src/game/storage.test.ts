import { describe, expect, it } from 'vitest';
import { bug, clean } from './fixtures';
import { INTRO, type Shift } from './shift';
import { loadDaily, saveDaily } from './storage';

const puzzles = [clean('a'), bug('b'), clean('c')];
const proof = { input: '0', expected: '0', actual: '1', mutation: { expected: '0', actual: '1' } };
const shift: Shift = {
  status: 'reviewing',
  number: 3,
  queue: [puzzles[1]!, puzzles[0]!, puzzles[2]!],
  results: [{ decision: 'broken', misses: 1, proof }],
  misses: 2,
};

function memory(initial: string | null = null) {
  let value = initial;
  return () => ({
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next;
    },
  });
}

it('restores what it saved', () => {
  const storage = memory();
  saveDaily(shift, storage);
  expect(loadDaily(puzzles, 3, storage)).toEqual(shift);
});

it('forgets the shift of another day', () => {
  const storage = memory();
  saveDaily(shift, storage);
  expect(loadDaily(puzzles, 4, storage)).toEqual(INTRO);
});

it('survives blocked storage', () => {
  const blocked = () => {
    throw new Error('SecurityError');
  };
  expect(() => saveDaily(shift, blocked)).not.toThrow();
  expect(loadDaily(puzzles, 3, blocked)).toEqual(INTRO);
});

describe('rejects corrupt data', () => {
  const valid = { ...shift, version: 1, queue: ['b', 'a', 'c'] };
  const approved = { decision: 'approved', misses: 0 };

  it('but accepts the data these cases are derived from', () => {
    expect(loadDaily(puzzles, 3, memory(JSON.stringify(valid)))).toEqual(shift);
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['an array', []],
    ['another version', { ...valid, version: 0 }],
    ['an unknown status', { ...valid, status: 'winning' }],
    ['an unknown puzzle', { ...valid, queue: ['b', 'a', 'gone'] }],
    ['a repeated puzzle', { ...valid, queue: ['b', 'b', 'a'] }],
    ['an empty queue', { ...valid, queue: [], results: [] }],
    ['too many misses', { ...valid, misses: 4 }],
    ['a fractional miss', { ...valid, misses: 0.5 }],
    ['an unknown decision', { ...valid, results: [{ decision: 'shrugged', misses: 0 }] }],
    [
      'a proof that is not text',
      { ...valid, results: [{ decision: 'broken', misses: 0, proof: {} }] },
    ],
    ['more results than requests', { ...valid, results: Array(4).fill(approved) }],
    ['a review with nothing left to review', { ...valid, results: Array(3).fill(approved) }],
    ['a reveal with nothing decided', { ...valid, status: 'reviewed', results: [], misses: 0 }],
    ['an unfinished shift marked finished', { ...valid, status: 'finished' }],
  ])('%s', (_name, data) => {
    expect(loadDaily(puzzles, 3, memory(JSON.stringify(data)))).toEqual(INTRO);
  });

  it('text that is not JSON', () => {
    expect(loadDaily(puzzles, 3, memory('{oops'))).toEqual(INTRO);
  });
});
