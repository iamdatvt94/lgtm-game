import type { Puzzle } from '../types';

const before = `function basketTotal(prices, percentOff) {
  let sum = 0;
  for (const price of prices) {
    sum += price;
  }
  const discount = Math.round((sum * percentOff) / 100);
  return sum - discount;
}`;

const after = `const discountOn = (amount, percentOff) =>
  Math.round((amount * percentOff) / 100);

function basketTotal(prices, percentOff) {
  let total = 0;
  for (const price of prices) {
    total += price - discountOn(price, percentOff);
  }
  return total;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: prices, percentOff.";
  const [prices, percentOff] = args;
  if (!Array.isArray(prices)) return "prices must be a list of numbers.";
  if (prices.length > 20) return "prices can hold at most 20 numbers.";
  for (const price of prices) {
    if (!Number.isInteger(price) || price < 1 || price > 100000) {
      return "Each price must be a whole number from 1 to 100000.";
    }
  }
  if (
    !Number.isInteger(percentOff) || Object.is(percentOff, -0) || percentOff < 0 || percentOff > 100
  ) {
    return "percentOff must be a whole number from 0 to 100.";
  }
  return true;
}`;

export const basketDiscount: Puzzle = {
  id: 'basket-discount',
  since: 1,
  title: 'Extract discountOn so receipts can reuse it',
  agent: 'Helper Function Helen',
  spec: `Returns what the customer pays for a basket, in whole cents.

- The discount is percentOff percent of the sum of all prices, rounded to the nearest cent. Exactly half a cent rounds up.
- The result is the sum of all prices minus that discount.
- prices holds 0 to 20 whole numbers of cents, each from 1 to 100000. percentOff is a whole number from 0 to 100.`,
  message:
    'Moved the discount into its own function, so the receipt page can show it next to each item. The formula is copied character for character.',
  fn: 'basketTotal',
  params: [
    { name: 'prices', type: 'number[]' },
    { name: 'percentOff', type: 'number' },
  ],
  exampleInput: '[1000, 2500], 10',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '[5, 5], 10',
  explanation:
    'The spec rounds once, on the sum. The new code rounds once per item, and the rounding errors add up. For two items at 5 cents and 10% off, the discount should be 1 cent, but each item rounds its half cent up and the customer gets 2.',
  incident: 'Half-price sale makes 1-cent screws free, customer arrives with a truck',
  incidentCost: 75_000,
};
