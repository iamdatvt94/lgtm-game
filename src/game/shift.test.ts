import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../puzzles/types';
import { bug, clean } from './fixtures';
import {
  balance,
  INTRO,
  lastChange,
  reduce,
  totalChange,
  type Action,
  type GameState,
  type Shift,
} from './shift';

const proof = { input: '0', expected: '0', actual: '1' };

const play = (state: GameState, ...actions: Action[]) => actions.reduce(reduce, state) as Shift;
const start = (...queue: Puzzle[]) => play(INTRO, { type: 'start', number: 1, queue });
const miss = (puzzleId: string, input = '1'): Action => ({ type: 'miss', puzzleId, input });
const approve = (puzzleId: string): Action => ({ type: 'approve', puzzleId });
const block = (puzzleId: string): Action => ({ type: 'block', puzzleId });
const breakIt = (puzzleId: string): Action => ({ type: 'break', puzzleId, proof });
const next = (puzzleId: string): Action => ({ type: 'next', puzzleId });

describe('money', () => {
  it('starts at $250,000', () => {
    expect(balance(start(clean('a')))).toBe(250_000);
    expect(lastChange(start(clean('a')))).toBeNull();
  });

  it.each<[string, Puzzle, Action, number]>([
    ['approving a clean change', clean('a'), approve('a'), 5_000],
    ['approving a bug', bug('a', 60_000), approve('a'), -60_000],
    ['breaking a bug', bug('a'), breakIt('a'), 20_000],
    ['blocking a clean change', clean('a'), block('a'), -10_000],
    ['blocking a bug', bug('a'), block('a'), -10_000],
    ['a miss', clean('a'), miss('a'), -2_000],
  ])('%s', (_name, puzzle, action, expected) => {
    const shift = play(start(puzzle), action);
    expect(balance(shift) - 250_000).toBe(expected);
    expect(lastChange(shift)).toBe(expected);
  });

  it('keeps the cost of misses after the decision', () => {
    const shift = play(start(bug('a')), miss('a', '1'), miss('a', '2'), breakIt('a'));
    expect(balance(shift)).toBe(266_000);
    expect(totalChange(shift.queue[0]!, shift.results[0]!)).toBe(16_000);
  });

  it('charges for the same input only once per request', () => {
    const once = play(start(clean('a'), clean('b')), miss('a', '1'));
    expect(reduce(once, miss('a', '1'))).toBe(once);
    const nextRequest = play(once, approve('a'), next('a'), miss('b', '1'));
    expect(balance(nextRequest)).toBe(251_000);
  });
});

describe('flow', () => {
  it('goes from review to reveal to the next request to the end', () => {
    let state: GameState = start(clean('a'), clean('b'));
    const statuses: string[] = [state.status];
    for (const action of [approve('a'), next('a'), block('b'), next('b')]) {
      state = reduce(state, action);
      statuses.push(state.status);
    }
    expect(statuses).toEqual(['reviewing', 'reviewed', 'reviewing', 'reviewed', 'finished']);
  });

  it('allows no probe after three misses, only a decision', () => {
    const exhausted = play(start(bug('a')), miss('a', '1'), miss('a', '2'), miss('a', '3'));
    expect(reduce(exhausted, miss('a', '4'))).toBe(exhausted);
    expect(reduce(exhausted, breakIt('a'))).toBe(exhausted);
    expect(reduce(exhausted, approve('a')).status).toBe('reviewed');
  });

  it('gives each request its own misses', () => {
    const state = play(start(clean('a'), clean('b')), miss('a'), approve('a'), next('a'));
    expect(state).toMatchObject({ status: 'reviewing', tried: [] });
  });

  it('shows the reveal before ending a bankrupt shift early', () => {
    const reveal = play(start(bug('a', 250_000), clean('b')), approve('a'));
    expect(reveal.status).toBe('reviewed');
    expect(reduce(reveal, next('a')).status).toBe('finished');
  });

  it('ends at once when a miss spends the last dollar', () => {
    const state = play(start(bug('a', 248_000), clean('b')), approve('a'), next('a'), miss('b'));
    expect(state.status).toBe('finished');
    expect(balance(state)).toBe(0);
  });
});

describe('illegal actions', () => {
  const reviewing = start(clean('a'), clean('b'));
  const reviewed = play(reviewing, approve('a'));
  const finished = play(start(clean('a')), approve('a'), next('a'));
  const begin: Action = { type: 'start', number: 2, queue: [clean('c')] };
  const leave: Action = { type: 'leave' };

  it.each<[string, GameState, Action[]]>([
    ['intro', INTRO, [approve('a'), next('a'), miss('a'), { ...begin, queue: [] }]],
    ['reviewing', reviewing, [begin, leave, next('a'), miss('b'), approve('b'), block('b')]],
    ['reviewed', reviewed, [begin, leave, approve('a'), block('a'), miss('a'), next('b')]],
    ['finished', finished, [begin, approve('a'), next('a'), miss('a')]],
  ])('are ignored in %s', (_name, state, actions) => {
    for (const action of actions) expect(reduce(state, action)).toBe(state);
  });
});
