import type { Puzzle } from '../types';

const before = `function shippingFee(subtotal, override) {
  if (override !== null) {
    return override;
  }
  if (subtotal >= 5000) {
    return 0;
  }
  return 599;
}`;

const after = `const FREE_SHIPPING_FROM = 5000;
const STANDARD_FEE = 599;

function shippingFee(subtotal, override) {
  const standard = subtotal >= FREE_SHIPPING_FROM ? 0 : STANDARD_FEE;
  return override || standard;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: subtotal, override.";
  const [subtotal, override] = args;
  const isCents = (value, max) =>
    Number.isInteger(value) && !Object.is(value, -0) && value >= 0 && value <= max;
  if (!isCents(subtotal, 1000000)) return "subtotal must be a whole number from 0 to 1000000.";
  if (override !== null && !isCents(override, 10000)) {
    return "override must be null or a whole number from 0 to 10000.";
  }
  return true;
}`;

export const shippingFee: Puzzle = {
  id: 'shipping-fee',
  since: 1,
  title: 'Name the magic numbers in shippingFee',
  agent: 'Tidy McRefactor',
  spec: `Returns the shipping fee for an order. All amounts are whole cents.

- override is the fee set by the support team, from 0 to 10000, or null if they did not set one. When it is set, it is the fee, whatever the subtotal.
- Otherwise shipping is free from a subtotal of 5000, and costs 599 below that.

subtotal is from 0 to 1000000.`,
  message:
    'Gave the magic numbers names and removed two if statements. Three branches walked in, one line walked out.',
  fn: 'shippingFee',
  params: [
    { name: 'subtotal', type: 'number' },
    { name: 'override', type: 'number | null' },
  ],
  exampleInput: '2500, 300',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '2500, 0',
  explanation:
    'An override of 0 means "ship it for free", but || treats 0 as if no override was set, so small orders are charged the standard fee. The old code only skipped null, which is what ?? does.',
  incident: 'Customers promised free shipping billed $5.99 for the apology',
  incidentCost: 40_000,
};
