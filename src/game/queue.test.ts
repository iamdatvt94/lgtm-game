import { describe, expect, it } from 'vitest';
import { puzzles as released } from '../puzzles';
import type { Puzzle } from '../puzzles/types';
import { clean } from './fixtures';
import { dailyQueue, puzzlesInEffect, shiftNumber, shuffledQueue } from './queue';
import { SHIFT_LENGTH } from './rules';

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
  expect(shuffledQueue(few, () => 0.99, 1).toSorted((a, b) => (a.id < b.id ? -1 : 1))).toEqual(few);
});

const idsOf = (list: readonly Puzzle[]) => list.map(({ id }) => id);
const daily = (list: readonly Puzzle[], number: number) => idsOf(dailyQueue(list, number));
const starting = (id: string, since: number, retired?: number): Puzzle => ({
  ...clean(id),
  since,
  ...(retired === undefined ? {} : { retired }),
});
/** Shifts before launch, the first ones and more than a year of later ones. */
const SHIFTS = Array.from({ length: 420 }, (_, i) => i - 10);

describe('puzzlesInEffect', () => {
  const list = [starting('late', 5), starting('first', 1), starting('gone', 2, 4)];
  const inEffect = (number: number) => idsOf(puzzlesInEffect(list, number));

  it.each([
    [1, ['first']],
    [2, ['first', 'gone']],
    [3, ['first', 'gone']],
    [4, ['first']],
    [5, ['first', 'late']],
    [500, ['first', 'late']],
  ])('shift %i draws from %j', (number, expected) => {
    expect(inEffect(number)).toEqual(expected);
  });

  it.each([0, -1, -400])('gives shift %i, before launch, the puzzles of shift 1', (number) => {
    expect(inEffect(number)).toEqual(inEffect(1));
    expect(idsOf(puzzlesInEffect(released, number))).toEqual(idsOf(puzzlesInEffect(released, 1)));
  });

  it('sorts by id in code unit order, which no locale can change', () => {
    const mixed = ['b', 'B', 'a-c', 'ab', 'a1', 'é'].map((id) => clean(id));
    expect(idsOf(puzzlesInEffect(mixed, 1))).toEqual(['B', 'a-c', 'a1', 'ab', 'b', 'é']);
  });

  it('leaves the list it was given alone', () => {
    const before = idsOf(list);
    puzzlesInEffect(list, 3);
    expect(idsOf(list)).toEqual(before);
  });
});

describe('the released puzzles', () => {
  const first = idsOf(released.filter(({ since }) => since === 1)).sort();

  it('give shift 1 exactly the first eight, each once', () => {
    expect(first).toHaveLength(SHIFT_LENGTH);
    expect(daily(released, 1).toSorted()).toEqual(first);
  });

  it.each([0, -1, -400])('give shift %i, before launch, the same eight', (number) => {
    expect(daily(released, number).toSorted()).toEqual(first);
  });

  it('fill every shift with eight distinct puzzles that are in effect', () => {
    for (const number of SHIFTS) {
      const queue = daily(released, number);
      expect(new Set(queue).size, `shift ${number}`).toBe(SHIFT_LENGTH);
      expect(idsOf(puzzlesInEffect(released, number))).toEqual(expect.arrayContaining(queue));
    }
  });

  it('never leave a shift with fewer than eight puzzles', () => {
    // The set changes only on a shift that is some puzzle's `since` or `retired`.
    const changes = released.flatMap(({ since, retired }) => [since, retired ?? since]);
    for (const number of new Set([1, ...changes, Math.max(...changes) + 1])) {
      const count = puzzlesInEffect(released, number).length;
      expect(count, `shift ${number}`).toBeGreaterThanOrEqual(SHIFT_LENGTH);
    }
  });

  it('have shifts 1 and 2 pinned, so no change can reorder a published shift', () => {
    expect(daily(released, 1)).toMatchInlineSnapshot(`
      [
        "location-count",
        "fewest-boxes",
        "shipping-fee",
        "worst-dip",
        "quiet-hours",
        "maintenance-windows",
        "basket-discount",
        "rate-limit",
      ]
    `);
    expect(daily(released, 2)).toMatchInlineSnapshot(`
      [
        "quiet-hours",
        "booking-overlap",
        "user-settings",
        "day-of-year",
        "sorted-insert",
        "shipping-fee",
        "badge-initials",
        "invoice-paid",
      ]
    `);
  });

  it('give the same shifts whatever the order of the list', () => {
    const rotated = [...released.slice(11), ...released.slice(0, 11)];
    const backwards = (id: string) => [...id].reverse().join('');
    const byEnding = released.toSorted((a, b) => (backwards(a.id) < backwards(b.id) ? -1 : 1));
    const orders = [released.toReversed(), rotated, byEnding];
    expect(new Set(orders.map((order) => idsOf(order).join())).size).toBe(orders.length);
    for (const number of SHIFTS) {
      for (const order of orders) expect(daily(order, number)).toEqual(daily(released, number));
    }
  });
});

describe('a puzzle that starts on a later shift', () => {
  // One id that sorts before every released id, one between two of them and one after them all.
  const NEW_IDS = ['0-before', 'm-between', 'zz-after'];

  it('has an id before, between or after the released ones', () => {
    const ids = idsOf(released).sort();
    expect(NEW_IDS[0]! < ids[0]!).toBe(true);
    expect(ids.some((id) => id < NEW_IDS[1]!) && ids.some((id) => id > NEW_IDS[1]!)).toBe(true);
    expect(NEW_IDS[2]! > ids.at(-1)!).toBe(true);
  });

  it('leaves the shift unchanged, wherever it is added and however its id sorts', () => {
    for (const number of SHIFTS) {
      const expected = daily(released, number);
      for (let position = 0; position <= released.length; position++) {
        for (const id of NEW_IDS) {
          const added = released.toSpliced(position, 0, starting(id, Math.max(number, 1) + 1));
          expect(daily(added, number), `${id} at ${position}, shift ${number}`).toEqual(expected);
        }
      }
    }
  });

  it('leaves the shift unchanged when several are added at once', () => {
    for (const number of SHIFTS) {
      const next = Math.max(number, 1) + 1;
      const added = [
        starting('0-before', next),
        ...released.slice(0, 9),
        starting('m-between', next + 1),
        starting('a-second', next),
        ...released.slice(9),
        starting('zz-after', next + 100),
      ];
      expect(daily(added, number), `shift ${number}`).toEqual(daily(released, number));
    }
  });

  it('does change shifts once it is in effect, so the tests above can fail', () => {
    for (const id of NEW_IDS) {
      const added = [...released, starting(id, 30)];
      const changed = SHIFTS.filter(
        (number) => daily(added, number).join() !== daily(released, number).join(),
      );
      expect(changed.length, id).toBeGreaterThan(0);
      expect(Math.min(...changed), id).toBeGreaterThanOrEqual(30);
      expect(SHIFTS.some((number) => daily(added, number).includes(id))).toBe(true);
    }
  });

  it('is never drawn before its shift, in the daily queue or in practice', () => {
    const added = [starting('0-before', 30), ...released, starting('zz-after', 30)];
    for (const number of SHIFTS.filter((shift) => shift < 30)) {
      expect(daily(added, number)).not.toContain('0-before');
      expect(daily(added, number)).not.toContain('zz-after');
      const practice = idsOf(shuffledQueue(added, () => (number + 10) / 421, number));
      expect(idsOf(puzzlesInEffect(released, number))).toEqual(expect.arrayContaining(practice));
    }
  });
});

describe('a retired puzzle', () => {
  const RETIRED = 6;
  const others = Array.from({ length: SHIFT_LENGTH }, (_, i) => clean(`p${i}`));
  const list = [...others.slice(0, 4), starting('old', 1, RETIRED), ...others.slice(4)];

  it('can be drawn on every shift before the one that retires it', () => {
    for (let number = -3; number < RETIRED; number++) {
      expect(idsOf(puzzlesInEffect(list, number)), `shift ${number}`).toContain('old');
    }
    expect([1, 2, 3, 4, 5].some((number) => daily(list, number).includes('old'))).toBe(true);
  });

  it('is never drawn on that shift or later, in the daily queue or in practice', () => {
    for (const number of SHIFTS.filter((shift) => shift >= RETIRED)) {
      expect(daily(list, number).toSorted(), `shift ${number}`).toEqual(idsOf(others));
      const practice = shuffledQueue(list, () => (number % 97) / 97, number);
      expect(idsOf(practice).toSorted(), `practice ${number}`).toEqual(idsOf(others));
    }
  });

  it('keeps earlier shifts as they were when a released puzzle is retired later', () => {
    for (const { id } of released) {
      const retiring = released.map((puzzle) =>
        puzzle.id === id ? { ...puzzle, retired: 40 } : puzzle,
      );
      for (const number of SHIFTS.filter((shift) => shift < 40)) {
        expect(daily(retiring, number), `${id}, shift ${number}`).toEqual(daily(released, number));
      }
      for (const number of SHIFTS.filter((shift) => shift >= 40)) {
        expect(daily(retiring, number), `${id}, shift ${number}`).not.toContain(id);
      }
    }
  });
});

it('draws practice from the puzzles of the shift it is given', () => {
  const list = [clean('p0'), clean('p1'), starting('tomorrow', 2)];
  const practice = (number: number) => idsOf(shuffledQueue(list, () => 0, number));
  expect(practice(1)).not.toContain('tomorrow');
  expect(practice(2)).toContain('tomorrow');
});
