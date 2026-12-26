import * as fc from 'fast-check';

/** How to fuzz one puzzle. Test code only: never import this from the game. */
export interface FuzzCase {
  /** Valid argument lists as plain JSON data, biased towards edge cases. */
  args: fc.Arbitrary<unknown[]>;
  /**
   * The spec, implemented a second time in a different way. It checks `reference` itself, which
   * matters most when `reference` is the same code as `before`.
   */
  oracle?: (...args: never[]) => unknown;
  /** Set when the spec asks for something new, so `before` is not expected to meet it. */
  newBehaviour?: true;
}

/** Any integer in the range, with the listed values picked about half of the time. */
const int = (min: number, max: number, ...edges: number[]) =>
  fc.oneof(fc.integer({ min, max }), fc.constantFrom(min, max, ...edges));

const hour = int(0, 23, 1, 12, 22);

/** Pairs from a short range collide often. Pairs from the full range cover the limits. */
const windows = (max: number) =>
  fc.array(
    fc
      .uniqueArray(fc.integer({ min: 0, max }), { minLength: 2, maxLength: 2 })
      .map((pair) => pair.sort((a, b) => a - b)),
    { maxLength: 20 },
  );

const requestTimes = fc
  .tuple(int(0, 60), fc.array(int(0, 90, 1, 10, 30, 59, 60, 61), { maxLength: 29 }))
  .map(([first, gaps]) => {
    const times = [first];
    for (const gap of gaps) times.push(times[times.length - 1]! + gap);
    return times;
  });

/**
 * Sorted lists. A short range gives many equal readings, the full range covers the limits, and
 * the last kind is always as long as the spec allows.
 */
const sortedReadings = fc
  .oneof(
    fc.array(fc.integer({ min: 0, max: 6 }), { maxLength: 20 }),
    fc.array(int(0, 1000, 1, 999), { maxLength: 20 }),
    fc.array(int(0, 1000, 1, 999), { minLength: 20, maxLength: 20 }),
  )
  .map((readings) => readings.sort((a, b) => a - b));

/** Keyed by puzzle id. Required for every `clean` puzzle, recommended for the others. */
export const fuzzCases: Partial<Record<string, FuzzCase>> = {
  'shipping-fee': {
    args: fc.tuple(int(0, 1_000_000, 4999, 5000, 5001), fc.option(int(0, 10_000, 1, 599))),
    oracle: (subtotal: number, override: number | null) => override ?? (subtotal < 5000 ? 599 : 0),
  },

  'quiet-hours': {
    args: fc.tuple(hour, hour, hour),
    oracle: (hour: number, start: number, end: number) => {
      for (let h = start; h !== end; h = (h + 1) % 24) {
        if (h === hour) return true;
      }
      return false;
    },
  },

  'location-count': {
    args: fc.tuple(
      fc.array(fc.tuple(int(1, 40, 2, 3), int(1, 120, 2, 99, 100, 101)), { maxLength: 50 }),
    ),
    oracle: (scans: number[][]) => new Set(scans.map((scan) => scan.join('/'))).size,
  },

  'worst-dip': {
    args: fc.tuple(
      fc.oneof(
        fc.array(fc.integer({ min: -5, max: 5 }), { maxLength: 50 }),
        fc.array(int(-1_000_000, 1_000_000, 0, -1, 1), { maxLength: 50 }),
      ),
    ),
    // A dip is a run of daily changes, so the worst one is the lowest sum of consecutive changes.
    oracle: (balances: number[]) => {
      let running = 0;
      let lowest = 0;
      for (let i = 1; i < balances.length; i++) {
        running = Math.min(0, running + balances[i]! - balances[i - 1]!);
        lowest = Math.min(lowest, running);
      }
      return Math.abs(lowest);
    },
  },

  'basket-discount': {
    args: fc.tuple(
      fc.array(int(1, 100_000, 5, 50, 99, 150), { maxLength: 20 }),
      int(0, 100, 1, 10, 33, 50, 99),
    ),
    oracle: (prices: number[], percentOff: number) => {
      const sum = prices.reduce((a, b) => a + b, 0);
      const hundredths = sum * percentOff + 50;
      return sum - (hundredths - (hundredths % 100)) / 100;
    },
  },

  'maintenance-windows': {
    args: fc.tuple(fc.oneof(windows(12), windows(60), windows(1440))),
    // Paints every covered minute, then reads the painted stretches back.
    oracle: (list: number[][]) => {
      const covered = new Set<number>();
      for (const [start, end] of list) {
        for (let minute = start!; minute < end!; minute++) covered.add(minute);
      }
      const starts = [...covered].filter((m) => !covered.has(m - 1)).sort((a, b) => a - b);
      return starts.map((start) => {
        let end = start;
        while (covered.has(end)) end++;
        return [start, end];
      });
    },
  },

  'rate-limit': {
    args: fc.tuple(requestTimes, int(1, 10, 2, 3)),
    // Only the limit-th most recent allowed request can cause a refusal.
    oracle: (times: number[], limit: number) => {
      const allowed: number[] = [];
      return times.map((time) => {
        const blocker = allowed[allowed.length - limit];
        if (blocker !== undefined && time - blocker < 60) return false;
        allowed.push(time);
        return true;
      });
    },
  },

  'fewest-boxes': {
    args: fc.tuple(
      int(1, 60, 59),
      fc.oneof(
        fc.uniqueArray(fc.integer({ min: 1, max: 12 }), { minLength: 1, maxLength: 5 }),
        fc.uniqueArray(int(1, 60), { minLength: 1, maxLength: 5 }),
      ),
    ),
    // Adds one box at a time and tracks every total that can be reached.
    oracle: (items: number, sizes: number[]) => {
      let totals = new Set([0]);
      for (let boxes = 1; boxes <= items; boxes++) {
        totals = new Set([...totals].flatMap((total) => sizes.map((size) => total + size)));
        if (totals.has(items)) return boxes;
        for (const total of totals) if (total > items) totals.delete(total);
      }
      return -1;
    },
  },

  'closest-departures': {
    args: fc.tuple(
      fc.oneof(
        fc.array(fc.integer({ min: 0, max: 30 }), { minLength: 2, maxLength: 20 }),
        fc.array(int(0, 1439, 9, 10, 99, 100, 999, 1000), { minLength: 2, maxLength: 20 }),
        fc.array(fc.integer({ min: 0, max: 1439 }), { minLength: 20, maxLength: 20 }),
      ),
    ),
    // Marks every minute with a bus, then measures from each marked minute to the one before it.
    oracle: (departures: number[]) => {
      const buses = new Map<number, number>();
      for (const minute of departures) buses.set(minute, (buses.get(minute) ?? 0) + 1);
      let smallest = Infinity;
      let previous = -Infinity;
      for (let minute = 0; minute < 1440; minute++) {
        const count = buses.get(minute) ?? 0;
        if (count > 1) return 0;
        if (count === 1) {
          smallest = Math.min(smallest, minute - previous);
          previous = minute;
        }
      }
      return smallest;
    },
  },

  'leaderboard-page': {
    args: fc.tuple(
      fc.oneof(
        fc.array(fc.integer({ min: 0, max: 12 }), { maxLength: 30 }),
        fc.array(int(0, 9999, 1, 9, 10, 99, 100), { maxLength: 30 }),
        fc.array(fc.integer({ min: 0, max: 9999 }), { minLength: 30, maxLength: 30 }),
      ),
      int(1, 10, 2, 3),
      int(1, 10, 2, 3),
    ),
    // Hands out the rows one rank at a time, always taking the best score that is left.
    oracle: (scores: number[], page: number, pageSize: number) => {
      const left = [...scores];
      const rows: number[] = [];
      for (let rank = 0; rank < page * pageSize && left.length > 0; rank++) {
        const best = Math.max(...left);
        left.splice(left.indexOf(best), 1);
        if (rank >= (page - 1) * pageSize) rows.push(best);
      }
      return rows;
    },
  },

  'sorted-insert': {
    args: fc
      .tuple(
        sortedReadings,
        int(0, 1000, 1, 999),
        fc.nat(),
        fc.constantFrom(-1, 0, 1),
        fc.boolean(),
      )
      .map(([readings, anywhere, pick, nudge, near]) => {
        // Half of the values sit on a reading or right next to one.
        const reading = readings[pick % Math.max(readings.length, 1)];
        const value =
          near && reading !== undefined ? Math.min(1000, Math.max(0, reading + nudge)) : anywhere;
        return [readings, value];
      }),
    // The insert position is the number of readings that have to stay in front of the value.
    oracle: (readings: number[], value: number) =>
      readings.filter((reading) => reading < value).length,
  },
};
