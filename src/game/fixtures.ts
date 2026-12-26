import type { Puzzle } from '../puzzles/types';

/** Puzzles for unit tests. Their code is never run. */
const puzzle = (id: string, extra: Partial<Puzzle>): Puzzle => ({
  id,
  since: 1,
  title: `Title of ${id}`,
  agent: 'test-agent',
  spec: 'Return the input.',
  message: 'Done.',
  fn: 'f',
  params: [{ name: 'x', type: 'number' }],
  exampleInput: '1',
  before: 'function f(x) { return x; }',
  after: 'function f(x) { return x; }',
  reference: 'function f(x) { return x; }',
  accepts: 'function accepts() { return true; }',
  verdict: 'clean',
  explanation: `Explanation of ${id}`,
  ...extra,
});

export const clean = (id: string) => puzzle(id, {});
export const bug = (id: string, incidentCost = 40_000) =>
  puzzle(id, {
    verdict: 'bug',
    breakingInput: '0',
    incident: `Incident of ${id}`,
    incidentCost,
  });
