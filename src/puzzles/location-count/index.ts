import type { Puzzle } from '../types';

const before = `function countLocations(scans) {
  const seen = [];
  for (const [aisle, shelf] of scans) {
    const known = seen.some(([a, s]) => a === aisle && s === shelf);
    if (!known) {
      seen.push([aisle, shelf]);
    }
  }
  return seen.length;
}`;

const after = `// One number per location, so a Set can compare them.
const locationId = (aisle, shelf) => aisle * 100 + shelf;

function countLocations(scans) {
  const seen = new Set();
  for (const [aisle, shelf] of scans) {
    seen.add(locationId(aisle, shelf));
  }
  return seen.size;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 1) return "Pass exactly one argument: scans.";
  const [scans] = args;
  if (!Array.isArray(scans)) return "scans must be a list of [aisle, shelf] pairs.";
  if (scans.length > 50) return "scans can hold at most 50 pairs.";
  for (const scan of scans) {
    if (!Array.isArray(scan) || scan.length !== 2) return "Each scan must be an [aisle, shelf] pair.";
    const [aisle, shelf] = scan;
    if (!Number.isInteger(aisle) || aisle < 1 || aisle > 40) {
      return "Each aisle must be a whole number from 1 to 40.";
    }
    if (!Number.isInteger(shelf) || shelf < 1 || shelf > 120) {
      return "Each shelf must be a whole number from 1 to 120.";
    }
  }
  return true;
}`;

export const locationCount: Puzzle = {
  id: 'location-count',
  since: 1,
  title: 'Count warehouse locations in linear time',
  agent: 'Big-O Bot',
  spec: `Returns how many different warehouse locations appear in a list of scans.

- Each scan is a pair [aisle, shelf]. Aisles are numbered 1 to 40. Every aisle has shelves numbered 1 to 120.
- Two scans are the same location only if both the aisle and the shelf are equal.
- The list holds 0 to 50 scans, in any order. The same location may be scanned many times.`,
  message:
    'The old code compared every scan with every other scan, which I took personally. A Set does it in one pass.',
  fn: 'countLocations',
  params: [{ name: 'scans', type: '[number, number][]' }],
  exampleInput: '[[3, 14], [3, 15], [3, 14]]',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '[[1, 101], [2, 1]]',
  explanation:
    'Multiplying the aisle by 100 leaves room for shelves up to 100, but shelves go up to 120. Aisle 1 shelf 101 and aisle 2 shelf 1 both become 201 and are counted once.',
  incident: 'Warehouse misplaces 800 shelves, insists they are "logically adjacent"',
  incidentCost: 60_000,
};
