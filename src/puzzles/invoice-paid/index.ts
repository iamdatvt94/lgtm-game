import type { Puzzle } from '../types';

const before = `function isPaidInFull(payments, amountDue) {
  let paidCents = 0;
  for (const payment of payments) {
    paidCents += Math.round(payment * 100);
  }
  return paidCents >= Math.round(amountDue * 100);
}`;

const after = `function isPaidInFull(payments, amountDue) {
  const paid = payments.reduce((sum, payment) => sum + payment, 0);
  return paid >= amountDue;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: payments, amountDue.";
  const [payments, amountDue] = args;
  const isAmount = (value, max) =>
    typeof value === "number" &&
    value >= 1 &&
    value <= max &&
    Math.round(value * 100) / 100 === value;
  if (!Array.isArray(payments)) return "payments must be a list of numbers.";
  if (payments.length > 10) return "payments can hold at most 10 amounts.";
  for (const payment of payments) {
    if (!isAmount(payment, 500)) {
      return "Each payment must be from 1 to 500 dollars, with at most two decimals.";
    }
  }
  if (!isAmount(amountDue, 5000)) {
    return "amountDue must be from 1 to 5000 dollars, with at most two decimals.";
  }
  return true;
}`;

export const invoicePaid: Puzzle = {
  id: 'invoice-paid',
  since: 2,
  title: 'Simplify isPaidInFull',
  agent: 'Delete-Key Dana',
  spec: `Tells whether an invoice is paid. Returns true when the payments add up to amountDue or more, and false otherwise.

- Every amount is a whole number of cents, written in dollars with at most two decimals, such as 12.5 or 30.25.
- payments holds 0 to 10 amounts, each from 1 to 500 dollars.
- amountDue is from 1 to 5000 dollars.
- With no payments, the invoice is not paid.`,
  message:
    'Replaced the loop with a reduce. Both sides of the comparison were multiplied by 100, so I cancelled it, the way you would in a fraction.',
  fn: 'isPaidInFull',
  params: [
    { name: 'payments', type: 'number[]' },
    { name: 'amountDue', type: 'number' },
  ],
  exampleInput: '[12.5, 30.25], 40',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '[1.2, 2.4], 3.6',
  explanation:
    'Most amounts with decimals have no exact binary form, so adding them directly leaves a tiny error. 1.2 + 2.4 gives 3.5999999999999996, which is below 3.6, so an invoice that was paid to the cent counts as unpaid. The old code rounded every amount to whole cents first, and whole numbers add up exactly.',
  incident: 'Customers who paid in full sent to collections over $0.0000000000000004',
  incidentCost: 85_000,
};
