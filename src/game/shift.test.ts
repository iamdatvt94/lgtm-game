import { describe, expect, it } from 'vitest';
import { bug, clean } from './fixtures';
import type { Puzzle } from '../puzzles/types';
import {
  balance,
  INTRO,
  reduce,
  totalChange,
  type Action,
  type GameState,
  type Shift,
} from './shift';

const proof = { input: '0', expected: '0', actual: '1' };

const play = (state: GameState, ...actions: Action[]) => actions.reduce(reduce, state);
const start = (...queue: Puzzle[]) => reduce(INTRO, { type: 'start', number: 1, queue }) as Shift;
const miss = (puzzleId: string): Action => ({ type: 'miss', puzzleId });

describe('money', () => {
  const change = (puzzle: Puzzle, ...actions: Action[]) =>
    balance(play(start(puzzle), ...actions) as Shift) - 250_000;

  it('starts at $250,000', () => {
    expect(balance(start(clean('a')))).toBe(250_000);
  });

  it.each<[string, Puzzle, Action, number]>([
    ['approving a clean change', clean('a'), { type: 'approve' }, 5_000],
    ['approving a bug', bug('a', 60_000), { type: 'approve' }, -60_000],
    ['breaking a bug', bug('a'), { type: 'break', puzzleId: 'a', proof }, 20_000],
    ['blocking a clean change', clean('a'), { type: 'block' }, -10_000],
    ['blocking a bug', bug('a'), { type: 'block' }, -10_000],
    ['a miss', clean('a'), miss('a'), -2_000],
  ])('%s', (_name, puzzle, action, expected) => {
    expect(change(puzzle, action)).toBe(expected);
  });

  it('keeps the cost of misses after the decision', () => {
    const shift = play(start(bug('a')), miss('a'), miss('a'), {
      type: 'break',
      puzzleId: 'a',
      proof,
    }) as Shift;
    expect(balance(shift)).toBe(266_000);
    expect(totalChange(shift.queue[0]!, shift.results[0]!)).toBe(16_000);
  });
});

describe('flow', () => {
  it('goes from review to reveal to the next request to the end', () => {
    let state: GameState = start(clean('a'), clean('b'));
    const statuses: string[] = [state.status];
    for (const type of ['approve', 'next', 'block', 'next'] as const) {
      state = reduce(state, { type });
      statuses.push(state.status);
    }
    expect(statuses).toEqual(['reviewing', 'reviewed', 'reviewing', 'reviewed', 'finished']);
  });

  it('allows no probe after three misses, only a decision', () => {
    const exhausted = play(start(bug('a')), miss('a'), miss('a'), miss('a'));
    expect(reduce(exhausted, miss('a'))).toBe(exhausted);
    expect(reduce(exhausted, { type: 'break', puzzleId: 'a', proof })).toBe(exhausted);
    expect(reduce(exhausted, { type: 'approve' }).status).toBe('reviewed');
  });

  it('gives each request its own misses', () => {
    const state = play(
      start(clean('a'), clean('b')),
      miss('a'),
      { type: 'approve' },
      { type: 'next' },
    );
    expect(state).toMatchObject({ status: 'reviewing', misses: 0 });
  });

  it('shows the reveal before ending a bankrupt shift early', () => {
    const reveal = play(start(bug('a', 250_000), clean('b')), { type: 'approve' });
    expect(reveal.status).toBe('reviewed');
    expect(reduce(reveal, { type: 'next' }).status).toBe('finished');
  });

  it('ends at once when a miss spends the last dollar', () => {
    const state = play(
      start(bug('a', 248_000), clean('b')),
      { type: 'approve' },
      { type: 'next' },
      miss('b'),
    ) as Shift;
    expect(state.status).toBe('finished');
    expect(balance(state)).toBe(0);
  });
});

describe('illegal actions', () => {
  const reviewing = start(clean('a'), clean('b'));
  const reviewed = reduce(reviewing, { type: 'approve' });
  const finished = play(start(clean('a')), { type: 'approve' }, { type: 'next' });
  const begin: Action = { type: 'start', number: 2, queue: [clean('c')] };

  it.each<[string, GameState, Action[]]>([
    ['intro', INTRO, [{ type: 'approve' }, { type: 'next' }, miss('a'), { ...begin, queue: [] }]],
    ['reviewing', reviewing, [begin, { type: 'next' }, { type: 'leave' }, miss('b')]],
    ['reviewed', reviewed, [begin, { type: 'approve' }, { type: 'block' }, miss('a'), miss('b')]],
    ['finished', finished, [begin, { type: 'approve' }, { type: 'next' }, miss('a')]],
  ])('are ignored in %s', (_name, state, actions) => {
    for (const action of actions) expect(reduce(state, action)).toBe(state);
  });
});
