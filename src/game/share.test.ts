import { expect, it } from 'vitest';
import type { Puzzle } from '../puzzles/types';
import { bug, clean } from './fixtures';
import { shareText } from './share';
import { INTRO, reduce, type Action, type GameState, type Shift } from './shift';

const proof = { input: '0', expected: '0', actual: '1' };
const shift: Shift = {
  status: 'finished',
  number: 12,
  queue: [clean('a'), bug('b'), bug('c'), clean('d'), bug('e'), clean('f')],
  results: [
    { decision: 'approved', misses: 0 },
    { decision: 'broken', misses: 1, proof },
    { decision: 'approved', misses: 0 },
    { decision: 'blocked', misses: 0 },
    { decision: 'blocked', misses: 0 },
  ],
  tried: [],
};

it('has the shift, the score, a symbol per request and the address', () => {
  expect(shareText(shift, 'https://example.test/')).toBe(
    'LGTM shift 12: 2 of 6 right\n🟩🟨🟥🟥🟥🟥\nhttps://example.test/',
  );
});

it('names practice as practice', () => {
  expect(shareText({ ...shift, number: null }, '')).toMatch(/^LGTM practice shift: /);
});

/** The text of every way to play `queue`, bankruptcies included. */
function everyText(queue: readonly Puzzle[]): Set<string> {
  const texts = new Set<string>();
  const visit = (state: GameState) => {
    if (state.status === 'intro') return;
    if (state.status === 'finished') {
      texts.add(shareText(state, ''));
      return;
    }
    const puzzleId = queue[state.results.length]!.id;
    const missed = reduce(state, { type: 'miss', puzzleId, input: '1' });
    const decisions: Action[] = [
      { type: 'approve', puzzleId },
      { type: 'block', puzzleId },
    ];
    // Only buggy code can be broken.
    if (queue[state.results.length]!.verdict === 'bug') {
      decisions.push({ type: 'break', puzzleId, proof });
    }
    for (const before of [state, missed]) {
      if (before.status === 'finished') visit(before);
      for (const decision of decisions) {
        visit(reduce(reduce(before, decision), { type: 'next', puzzleId }));
      }
    }
  };
  visit(reduce(INTRO, { type: 'start', number: 1, queue }));
  return texts;
}

it('says nothing about which requests are buggy, whatever the player did', () => {
  // Real incident costs, so many of these shifts end early.
  const costs = [40_000, 0, 60_000, 0, 75_000, 0, 90_000, 120_000];
  const queue = costs.map((cost, i) => (cost > 0 ? bug(`p${i}`, cost) : clean(`p${i}`)));
  const opposite = costs.map((cost, i) => (cost > 0 ? clean(`p${i}`) : bug(`p${i}`, 100_000)));

  // Each text could equally come from a shift where every verdict is the opposite.
  const texts = everyText(queue);
  expect(texts.size).toBe(3 ** 8);
  expect(everyText(opposite)).toEqual(texts);
}, 30_000);
