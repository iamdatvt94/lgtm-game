import type { Puzzle } from '../types';

const before = `function fewestBoxes(items, sizes) {
  const best = [0];
  for (let n = 1; n <= items; n++) {
    best[n] = Infinity;
    for (const size of sizes) {
      if (size <= n) {
        best[n] = Math.min(best[n], best[n - size] + 1);
      }
    }
  }
  return best[items] === Infinity ? -1 : best[items];
}`;

const after = `function fewestBoxes(items, sizes) {
  const largestFirst = [...sizes].sort((a, b) => b - a);

  function pack(left, from) {
    if (left === 0) return 0;
    for (let i = from; i < largestFirst.length; i++) {
      if (largestFirst[i] > left) continue;
      const rest = pack(left - largestFirst[i], i);
      if (rest !== -1) return rest + 1;
    }
    return -1;
  }

  return pack(items, 0);
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: items, sizes.";
  const [items, sizes] = args;
  const isCount = (value) => Number.isInteger(value) && value >= 1 && value <= 60;
  if (!isCount(items)) return "items must be a whole number from 1 to 60.";
  if (!Array.isArray(sizes) || sizes.length < 1 || sizes.length > 5) {
    return "sizes must be a list of 1 to 5 numbers.";
  }
  for (const size of sizes) {
    if (!isCount(size)) return "Each size must be a whole number from 1 to 60.";
  }
  if (new Set(sizes).size !== sizes.length) return "sizes must all be different.";
  return true;
}`;

export const fewestBoxes: Puzzle = {
  id: 'fewest-boxes',
  since: 1,
  title: 'Pack boxes without the lookup table',
  agent: 'Boxworth',
  spec: `Returns the smallest number of boxes that hold exactly the given number of items.

- Every box must be completely full. Each size can be used any number of times.
- If no combination of full boxes holds exactly that many items, the result is -1.
- items is a whole number from 1 to 60. sizes holds 1 to 5 different whole numbers from 1 to 60, in any order, and must not be modified.`,
  message:
    'The old version filled in a table for every smaller order, including ones nobody placed. This one packs the biggest boxes first and backs up when the items do not fit.',
  fn: 'fewestBoxes',
  params: [
    { name: 'items', type: 'number' },
    { name: 'sizes', type: 'number[]' },
  ],
  exampleInput: '10, [2, 5]',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '6, [1, 3, 4]',
  explanation:
    'It returns the first combination that fits, not the smallest. For 6 items it starts with the box of 4 and finishes with two boxes of 1, which makes 3 boxes. Two boxes of 3 would do.',
  incident: 'Order that fits in 2 boxes arrives in 30, 29 of them holding one sock',
  incidentCost: 120_000,
};
