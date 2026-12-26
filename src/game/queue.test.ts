import { describe, expect, it } from 'vitest';
import { clean } from './fixtures';
import { dailyQueue, shiftNumber, shuffledQueue } from './queue';

const puzzles = Array.from({ length: 10 }, (_, i) => clean(`p${i}`));
const ids = (number: number) => dailyQueue(puzzles, number).map(({ id }) => id);

describe('shiftNumber', () => {
  it.each([
    ['2026-12-27T00:00:00Z', 1],
    ['2026-12-27T23:59:59.999Z', 1],
    ['2026-12-28T00:00:00Z', 2],
    ['2026-12-28T01:00:00+07:00', 1],
    ['2027-12-27T12:00:00Z', 366],
  ])('%s is shift %i', (date, expected) => {
    expect(shiftNumber(new Date(date))).toBe(expected);
  });
});

describe('dailyQueue', () => {
  it('gives the same eight distinct puzzles for the same shift', () => {
    expect(ids(5)).toEqual(ids(5));
    expect(new Set(ids(5)).size).toBe(8);
  });

  it('is pinned, so a refactor cannot reorder a published shift', () => {
    expect(ids(1)).toMatchInlineSnapshot(`
      [
        "p7",
        "p8",
        "p3",
        "p2",
        "p1",
        "p5",
        "p9",
        "p4",
      ]
    `);
  });

  it('changes between days', () => {
    expect(new Set([1, 2, 3, 4, 5].map((number) => ids(number).join())).size).toBe(5);
  });
});

it('keeps every puzzle when there are fewer than eight', () => {
  const few = puzzles.slice(0, 3);
  expect(shuffledQueue(few, () => 0.99).toSorted((a, b) => (a.id < b.id ? -1 : 1))).toEqual(few);
});
