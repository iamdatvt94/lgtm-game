import type { Puzzle } from '../types';

const before = `function insertPosition(readings, value) {
  for (let i = 0; i < readings.length; i++) {
    if (readings[i] >= value) {
      return i;
    }
  }
  return readings.length;
}`;

const after = `function insertPosition(readings, value) {
  let lo = 0;
  let hi = readings.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (readings[mid] < value) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: readings, value.";
  const [readings, value] = args;
  const isReading = (item) =>
    Number.isInteger(item) && !Object.is(item, -0) && item >= 0 && item <= 1000;
  if (!Array.isArray(readings)) return "readings must be a list of numbers.";
  if (readings.length > 20) return "readings can hold at most 20 numbers.";
  let previous = 0;
  for (const reading of readings) {
    if (!isReading(reading)) return "Each reading must be a whole number from 0 to 1000.";
    if (reading < previous) return "readings must be in ascending order.";
    previous = reading;
  }
  if (!isReading(value)) return "value must be a whole number from 0 to 1000.";
  return true;
}`;

export const sortedInsert: Puzzle = {
  id: 'sorted-insert',
  since: 2,
  title: 'Find the insert position by halving the list',
  agent: 'Halfway Hank',
  spec: `Finds where a new sensor reading belongs in a list that is kept sorted.

- readings holds 0 to 20 whole numbers from 0 to 1000, in ascending order. Equal readings are allowed.
- value is a whole number from 0 to 1000.
- Returns the index of the first reading that is greater than or equal to value. If there is no such reading, returns the length of the list.
- So inserting value at that index keeps the list sorted, and a value that is already in the list goes in front of its equals.
- The function must not change readings.`,
  message:
    'The scan started at the front of the list every time. Now the range is halved on each step, so twenty readings take five looks at most. hi starts one past the end, and that is on purpose.',
  fn: 'insertPosition',
  params: [
    { name: 'readings', type: 'number[]' },
    { name: 'value', type: 'number' },
  ],
  exampleInput: '[120, 250, 310, 400], 300',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'clean',
  explanation:
    'The answer always lies from lo to hi, both ends included, which is why hi starts at the length: that is the answer when every reading is smaller. mid is always below hi, so the code never reads past the end. hi = mid keeps a reading that may be the answer and lo = mid + 1 drops one that cannot be, so when lo meets hi they point at the first reading that is not smaller than value.',
};
