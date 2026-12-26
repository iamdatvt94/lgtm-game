import type { Puzzle } from '../types';

const before = `function worstDip(balances) {
  let worst = 0;
  for (let i = 0; i < balances.length; i++) {
    for (let j = i + 1; j < balances.length; j++) {
      worst = Math.max(worst, balances[i] - balances[j]);
    }
  }
  return worst;
}`;

const after = `function worstDip(balances) {
  let worst = 0;
  let lowest = Infinity;
  for (let i = balances.length - 1; i >= 0; i--) {
    lowest = Math.min(lowest, balances[i]);
    worst = Math.max(worst, balances[i] - lowest);
  }
  return worst;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 1) return "Pass exactly one argument: balances.";
  const [balances] = args;
  if (!Array.isArray(balances)) return "balances must be a list of numbers.";
  if (balances.length > 50) return "balances can hold at most 50 numbers.";
  for (const balance of balances) {
    if (!Number.isInteger(balance) || Object.is(balance, -0) || Math.abs(balance) > 1000000) {
      return "Each balance must be a whole number from -1000000 to 1000000.";
    }
  }
  return true;
}`;

export const worstDip: Puzzle = {
  id: 'worst-dip',
  since: 1,
  title: 'Find the worst dip in a single pass',
  agent: 'Captain Hindsight',
  spec: `Returns the largest fall in an account balance: the biggest value of (earlier balance - later balance) over all pairs of days. The two days do not have to be next to each other.

- balances holds one whole number per day, oldest first, each from -1000000 to 1000000.
- If the balance never falls, or there are fewer than two days, the result is 0.
- The list holds 0 to 50 days.`,
  message:
    'Two nested loops became one. It reads the history backwards, which is also how the finance team reads it.',
  fn: 'worstDip',
  params: [{ name: 'balances', type: 'number[]' }],
  exampleInput: '[100, 80, 120, 90]',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'clean',
  explanation:
    'Going backwards, lowest is the smallest balance from the current day onwards, which is the best partner for that day. Including the day itself only adds a difference of 0, which can never beat the starting value of worst.',
};
