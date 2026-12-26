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

/** A few names, so that order lines often hit the same product, and sometimes one not in stock. */
const product = fc.constantFrom('tent', 'stove', 'lamp', 'rope', 'a', 'abcdefgh', 'mug');

/** Small counts make orders that just fit or just fail. Large ones cover the limits. */
const stockAndOrder = fc.oneof(int(3, 100, 1, 2), fc.constant(100)).chain((most) =>
  fc.tuple(
    fc
      .uniqueArray(fc.tuple(product, int(0, most, 1, 2)), {
        maxLength: 6,
        selector: ([name]) => name,
      })
      .map((entries) => Object.fromEntries(entries) as Record<string, number>),
    fc.array(fc.tuple(product, int(1, most, 2, 3)), { maxLength: 6 }),
  ),
);

const seatsAndTaken = fc
  .tuple(int(1, 6, 2), int(1, 8, 2))
  .chain(([rows, seatsPerRow]) =>
    fc.tuple(
      fc.constant(rows),
      fc.constant(seatsPerRow),
      fc.array(fc.tuple(int(0, rows - 1), int(0, seatsPerRow - 1)), { maxLength: 10 }),
    ),
  );

/** One [arrival, departure] pair with arrival before departure. */
const booking = (lastDay: number) =>
  fc
    .uniqueArray(int(1, lastDay), { minLength: 2, maxLength: 2 })
    .map((days) => days.sort((a, b) => a - b));

/** A short season gives touching, nested and equal bookings. A whole year covers the limits. */
const twoBookings = fc.oneof(
  fc.tuple(booking(6), booking(6)),
  fc.tuple(booking(365), booking(365)),
  booking(365).map((a) => [a, [...a]]),
  // The second booking starts or ends where the first one does.
  fc
    .tuple(booking(365), int(1, 365), fc.constantFrom(0, 1), fc.boolean())
    .filter(([a, day, shared]) => day !== a[shared]!)
    .map(([a, day, shared, swap]) => {
      const b = [a[shared]!, day].sort((x, y) => x - y);
      return swap ? [b, a] : [a, b];
    }),
);

/** Keyed by puzzle id. Required for every `clean` puzzle, recommended for the others. */
export const fuzzCases: Partial<Record<string, FuzzCase>> = {
  'shipping-fee': {
    args: fc.tuple(int(0, 1_000_000, 4999, 5000, 5001), fc.option(int(0, 10_000, 1, 599))),
    oracle: (subtotal: number, override: number | null) => override ?? (subtotal < 5000 ? 599 : 0),
  },

  'seat-map': {
    args: seatsAndTaken,
    // Asks, seat by seat, whether the seat is on the list.
    oracle: (rows: number, seatsPerRow: number, taken: number[][]) =>
      Array.from({ length: rows }, (_, row) =>
        Array.from({ length: seatsPerRow }, (_, seat) =>
          taken.some((pair) => pair[0] === row && pair[1] === seat) ? 1 : 0,
        ),
      ),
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

  'booking-overlap': {
    args: twoBookings,
    // Looks for a day of the first booking that the second one occupies too.
    oracle: (a: number[], b: number[]) => {
      for (let day = a[0]!; day < a[1]!; day++) {
        if (day >= b[0]! && day < b[1]!) return true;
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

  'fill-order': {
    args: stockAndOrder,
    // Adds up what is ordered of each product, without tracking anything line by line.
    oracle: (stock: Record<string, number>, lines: [string, number][]) => {
      const ordered = (product: string) =>
        lines.reduce((sum, [name, quantity]) => (name === product ? sum + quantity : sum), 0);
      const names = Object.keys(stock);
      const filled =
        lines.every(([name]) => names.includes(name)) &&
        names.every((name) => ordered(name) <= stock[name]!);
      return Object.fromEntries(
        names.map((name) => [name, stock[name]! - (filled ? ordered(name) : 0)]),
      );
    },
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
};
