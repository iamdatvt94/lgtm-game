import type { Puzzle } from '../types';

const before = `function seatMap(rows, seatsPerRow, taken) {
  const map = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let s = 0; s < seatsPerRow; s++) {
      row.push(0);
    }
    map.push(row);
  }
  for (const [row, seat] of taken) {
    map[row][seat] = 1;
  }
  return map;
}`;

const after = `function seatMap(rows, seatsPerRow, taken) {
  const map = Array(rows).fill(Array(seatsPerRow).fill(0));
  for (const [row, seat] of taken) {
    map[row][seat] = 1;
  }
  return map;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 3) return "Pass exactly three arguments: rows, seatsPerRow, taken.";
  const [rows, seatsPerRow, taken] = args;
  const isIndex = (value, size) =>
    Number.isInteger(value) && !Object.is(value, -0) && value >= 0 && value < size;
  if (!Number.isInteger(rows) || rows < 1 || rows > 6) {
    return "rows must be a whole number from 1 to 6.";
  }
  if (!Number.isInteger(seatsPerRow) || seatsPerRow < 1 || seatsPerRow > 8) {
    return "seatsPerRow must be a whole number from 1 to 8.";
  }
  if (!Array.isArray(taken)) return "taken must be a list of [row, seat] pairs.";
  if (taken.length > 10) return "taken can hold at most 10 pairs.";
  for (const pair of taken) {
    if (!Array.isArray(pair) || pair.length !== 2) {
      return "Each taken seat must be a [row, seat] pair.";
    }
    if (!isIndex(pair[0], rows)) return "Each row must be a whole number from 0 to rows - 1.";
    if (!isIndex(pair[1], seatsPerRow)) {
      return "Each seat must be a whole number from 0 to seatsPerRow - 1.";
    }
  }
  return true;
}`;

export const seatMap: Puzzle = {
  id: 'seat-map',
  since: 2,
  title: 'Build the seat map without the nested loops',
  agent: 'Loopless Lou',
  spec: `Builds the seat map for one screening. Returns a list of rows. Each row is a list with one number per seat: 1 if the seat is taken, 0 if it is free.

- rows is the number of rows, a whole number from 1 to 6. seatsPerRow is the number of seats in every row, a whole number from 1 to 8.
- taken holds 0 to 10 pairs [row, seat]. Rows and seats are numbered from 0, so row is from 0 to rows - 1 and seat is from 0 to seatsPerRow - 1.
- A seat may be listed more than once. It is taken all the same.
- Every seat that is not listed is free. taken must not be changed.`,
  message:
    'Two nested loops and seven lines, all to write down a grid of zeros. fill does that in one line. The part that marks the taken seats is the same as before.',
  fn: 'seatMap',
  params: [
    { name: 'rows', type: 'number' },
    { name: 'seatsPerRow', type: 'number' },
    { name: 'taken', type: '[number, number][]' },
  ],
  exampleInput: '2, 4, [[0, 1], [1, 1]]',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '2, 4, [[0, 1]]',
  explanation:
    'fill puts the same row array into every slot, so the map is one row listed several times. Marking a seat in one row marks that seat in every row. The old loops made a new array for each row.',
  incident: 'Premiere sells out after 8 tickets, plays to 8 people',
  incidentCost: 60_000,
};
