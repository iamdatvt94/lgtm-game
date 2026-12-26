import type { Puzzle } from '../types';

const before = `function monthlyCharge(seats) {
  const first = Math.min(seats, 10);
  const next = Math.min(Math.max(seats - 10, 0), 40);
  const rest = Math.max(seats - 50, 0);
  return first * 1200 + next * 1000 + rest * 800;
}`;

const after = `const PRICES = [
  { upTo: 10, price: 1200 },
  { upTo: 50, price: 1000 },
  { upTo: Infinity, price: 800 },
];

function monthlyCharge(seats) {
  const { price } = PRICES.find((band) => seats <= band.upTo);
  return seats * price;
}`;

const reference = `function monthlyCharge(seats) {
  let total = 0;
  for (let seat = 1; seat <= seats; seat++) {
    if (seat <= 10) total += 1200;
    else if (seat <= 50) total += 1000;
    else total += 800;
  }
  return total;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 1) return "Pass exactly one argument: seats.";
  const [seats] = args;
  if (!Number.isInteger(seats) || Object.is(seats, -0) || seats < 0 || seats > 500) {
    return "seats must be a whole number from 0 to 500.";
  }
  return true;
}`;

export const seatPricing: Puzzle = {
  id: 'seat-pricing',
  since: 2,
  title: 'Move the seat prices into a table',
  agent: 'Lookup Larry',
  spec: `Returns the monthly charge for a team, in whole cents. The price of a seat depends on its position in the team:

- seats 1 to 10 cost 1200 each,
- seats 11 to 50 cost 1000 each,
- seats 51 and above cost 800 each.

The charge is the sum of the prices of all seats in the team. seats is a whole number from 0 to 500.`,
  message:
    'The three price bands were hiding in four lines of Math.min and Math.max. Now they are a table that the sales team can read, and a fourth band is a one-line change.',
  fn: 'monthlyCharge',
  params: [{ name: 'seats', type: 'number' }],
  exampleInput: '8',
  before,
  after,
  reference,
  accepts,
  verdict: 'bug',
  breakingInput: '11',
  explanation:
    'The spec prices each seat by its own position, so the first 10 seats cost 1200 each in a team of any size. The new code picks one price from the size of the team and charges it for every seat. A team of 11 should pay 13000 and pays 11000, which is less than a team of 10 pays.',
  incident: 'Customers find that an 11th seat lowers the bill, and hire accordingly',
  incidentCost: 70_000,
};
