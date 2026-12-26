import type { Puzzle } from '../types';

const before = `function splitBill(total, people) {
  const share = Math.floor(total / people);
  const remainder = total % people;
  const shares = [];
  for (let i = 0; i < people; i++) {
    shares.push(i < remainder ? share + 1 : share);
  }
  return shares;
}`;

const after = `function splitBill(total, people) {
  return Array.from({ length: people }, (_, i) =>
    Math.floor((total + people - 1 - i) / people),
  );
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: total, people.";
  const [total, people] = args;
  if (!Number.isInteger(total) || Object.is(total, -0) || total < 0 || total > 100000) {
    return "total must be a whole number from 0 to 100000.";
  }
  if (!Number.isInteger(people) || people < 1 || people > 20) {
    return "people must be a whole number from 1 to 20.";
  }
  return true;
}`;

export const splitBill: Puzzle = {
  id: 'split-bill',
  since: 2,
  title: 'Split the bill without a remainder variable',
  agent: 'Closed-Form Clara',
  spec: `Splits a bill between the people at a table. Returns a list with what each person pays, in whole cents, in seating order.

- Everyone pays total divided by people, rounded down.
- The cents that are left over are handed out one per person, starting with the first person.
- total is a whole number of cents from 0 to 100000. people is a whole number from 1 to 20.`,
  message:
    'Each share is now computed on its own, so there is no remainder to keep in sync with the loop. The numerator shrinks by one per person, and that is all the bookkeeping the leftover cents ever needed.',
  fn: 'splitBill',
  params: [
    { name: 'total', type: 'number' },
    { name: 'people', type: 'number' },
  ],
  exampleInput: '1000, 3',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'clean',
  explanation:
    'Write total as share * people + left, where left is smaller than people. Person i, counted from 0, pays share plus (left + people - 1 - i) divided by people, rounded down. That extra part is 1 when i is below left and 0 otherwise, so the first left people pay one cent more, exactly as before, and no cent is lost.',
};
