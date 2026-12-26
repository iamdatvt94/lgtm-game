import type { Puzzle } from '../types';

const before = `function smallestGap(departures) {
  let smallest = Infinity;
  for (let i = 0; i < departures.length; i++) {
    for (let j = i + 1; j < departures.length; j++) {
      smallest = Math.min(smallest, Math.abs(departures[i] - departures[j]));
    }
  }
  return smallest;
}`;

const after = `function smallestGap(departures) {
  const sorted = [...departures].sort();
  let smallest = Infinity;
  for (let i = 1; i < sorted.length; i++) {
    smallest = Math.min(smallest, sorted[i] - sorted[i - 1]);
  }
  return smallest;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 1) return "Pass exactly one argument: departures.";
  const [departures] = args;
  if (!Array.isArray(departures)) return "departures must be a list of numbers.";
  if (departures.length < 2 || departures.length > 20) {
    return "departures must hold 2 to 20 numbers.";
  }
  for (const minute of departures) {
    if (!Number.isInteger(minute) || Object.is(minute, -0) || minute < 0 || minute > 1439) {
      return "Each departure must be a whole number from 0 to 1439.";
    }
  }
  return true;
}`;

export const closestDepartures: Puzzle = {
  id: 'closest-departures',
  since: 2,
  title: 'Find the closest departures without comparing every pair',
  agent: 'Neighbourly Nell',
  spec: `Returns the smallest gap, in minutes, between any two departures from one bus stop.

- departures holds 2 to 20 whole numbers from 0 to 1439: the minute of the day at which each bus leaves. They come in any order.
- The gap between two departures is the later minute minus the earlier one, so it is never negative. Two buses that leave in the same minute have a gap of 0.
- The function must not change departures.`,
  message:
    'Comparing every bus with every other bus is how a timetable ends up late. Once the departures are in order, the closest two are always next to each other, so one pass over the neighbours is enough.',
  fn: 'smallestGap',
  params: [{ name: 'departures', type: 'number[]' }],
  exampleInput: '[540, 615, 480, 600]',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '[9, 10]',
  explanation:
    'Without a compare function, sort() orders numbers as text, so 10 comes before 9 and the list is not in number order. The neighbours are then subtracted the wrong way round and the smallest gap comes out negative. It needed sort((a, b) => a - b).',
  incident: 'Bus timetable lists a gap of -1 minutes, passengers advised to board before arriving',
  incidentCost: 50_000,
};
