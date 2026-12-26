import type { Puzzle } from '../types';

const before = `function fillOrder(stock, lines) {
  const wanted = {};
  for (const [product, quantity] of lines) {
    wanted[product] = (wanted[product] ?? 0) + quantity;
  }
  for (const product of Object.keys(wanted)) {
    if ((stock[product] ?? 0) < wanted[product]) {
      return { ...stock };
    }
  }
  const left = { ...stock };
  for (const product of Object.keys(wanted)) {
    left[product] -= wanted[product];
  }
  return left;
}`;

const after = `function fillOrder(stock, lines) {
  const left = { ...stock };
  for (const [product, quantity] of lines) {
    const available = left[product] ?? 0;
    if (available < quantity) {
      return left;
    }
    left[product] = available - quantity;
  }
  return left;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: stock, lines.";
  const [stock, lines] = args;
  const isCount = (value, min) =>
    Number.isInteger(value) && !Object.is(value, -0) && value >= min && value <= 100;
  const isName = (value) => typeof value === "string" && /^[a-z]{1,8}$/.test(value);
  if (
    stock === null ||
    typeof stock !== "object" ||
    Object.getPrototypeOf(stock) !== Object.prototype
  ) {
    return "stock must be an object such as { tent: 4, stove: 2 }.";
  }
  const products = Object.keys(stock);
  if (products.length > 6) return "stock can hold at most 6 products.";
  for (const product of products) {
    if (!isName(product)) return "Each product name must be 1 to 8 lowercase letters, a to z.";
    if (!isCount(stock[product], 0)) {
      return "Each stock count must be a whole number from 0 to 100.";
    }
  }
  if (!Array.isArray(lines)) return "lines must be a list of [product, quantity] pairs.";
  if (lines.length > 6) return "lines can hold at most 6 order lines.";
  for (const line of lines) {
    if (!Array.isArray(line) || line.length !== 2) {
      return "Each order line must be a [product, quantity] pair.";
    }
    if (!isName(line[0])) return "Each product name must be 1 to 8 lowercase letters, a to z.";
    if (!isCount(line[1], 1)) return "Each quantity must be a whole number from 1 to 100.";
  }
  return true;
}`;

export const fillOrder: Puzzle = {
  id: 'fill-order',
  since: 2,
  title: 'Fill an order in a single pass',
  agent: 'Single-Pass Sam',
  spec: `Takes an order off the stock of a warehouse, all or nothing. Returns the stock after the order.

- stock maps each product name to the units on the shelf: 0 to 6 products, each with a whole number from 0 to 100. A name is 1 to 8 lowercase letters, a to z.
- lines holds 0 to 6 order lines. Each line is a pair [product, quantity], and each quantity is a whole number from 1 to 100.
- A product may appear on several lines. Its lines add up.
- The order can be filled when, for every product on it, the total quantity ordered is no more than the units in stock. Ordering exactly what is in stock is fine. A product that is not in stock has no units, so a line for it cannot be filled.
- If the order can be filled, the result is the stock with every ordered quantity taken off. A product that drops to 0 stays in the result.
- If it cannot be filled, nothing ships, and the result is the stock exactly as it was.
- The result is a new object with the same products as stock, in the same order. stock and lines must not be changed.`,
  message:
    'The old version walked the order three times and built a second object just to add things up. Now every line is checked and taken off the shelf in one pass. It still works on a copy, so the stock that was passed in is never touched.',
  fn: 'fillOrder',
  params: [
    { name: 'stock', type: 'Record<string, number>' },
    { name: 'lines', type: '[string, number][]' },
  ],
  exampleInput: '{"tent": 4, "stove": 2}, [["tent", 1], ["stove", 2]]',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '{"tent": 4, "stove": 2}, [["tent", 1], ["stove", 3]]',
  explanation:
    'The new code takes each line off its copy as it goes. When a later line cannot be filled, it returns that copy, so the earlier lines stay deducted although nothing ships. The old code checked the whole order before it took anything off.',
  incident: 'Warehouse reports 300 tents missing, finds all of them on the shelf',
  incidentCost: 70_000,
};
