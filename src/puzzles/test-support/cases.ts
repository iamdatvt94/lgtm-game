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

/** Dollars with at most two decimals, built from whole cents so that every value is exact. */
const dollars = (min: number, max: number, ...edges: number[]) =>
  int(min * 100, max * 100, ...edges.map((edge) => Math.round(edge * 100))).map(
    (cents) => cents / 100,
  );

/**
 * Three in four invoices are due within one cent of what was paid, where the answer changes. The
 * others, and those whose amount would leave the allowed range, are due any amount. At least one
 * list in five is the longest that the spec allows, with payments at the top of their range.
 */
const invoices = fc
  .tuple(
    fc.oneof(
      {
        weight: 8,
        arbitrary: fc.array(dollars(1, 500, 1.1, 1.2, 2.2, 2.4, 4.35), { maxLength: 10 }),
      },
      { weight: 1, arbitrary: fc.array(dollars(499, 500), { minLength: 10, maxLength: 10 }) },
      { weight: 1, arbitrary: fc.constant(Array.from({ length: 10 }, () => 500)) },
    ),
    dollars(1, 5000),
    fc.constantFrom(null, -1, 0, 1),
  )
  .map(([payments, anyAmount, offset]) => {
    const paid = payments.reduce((sum, payment) => sum + Math.round(payment * 100), 0);
    const due = offset === null ? 0 : paid + offset;
    return [payments, due >= 100 && due <= 500_000 ? due / 100 : anyAmount];
  });

const DAY_MS = 86_400_000;

/** Date.UTC is the calendar that JavaScript ships with. It reads no clock and no time zone. */
const lastDayOf = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Real dates only: a day past the end of its month becomes the last day of that month. */
const dates = fc
  .tuple(int(2000, 2199, 2023, 2024, 2096, 2100, 2104), int(1, 12, 2, 3), int(1, 31, 2, 28, 29, 30))
  .map(([year, month, day]) => [year, month, Math.min(day, lastDayOf(year, month))]);

/** Half of the times are spread over the day. The other half sit on, or right next to, a slot start. */
const slotTimes = fc.oneof(
  fc.tuple(int(0, 1439, 1, 720), int(1, 240, 2, 7, 15, 30, 60)),
  fc
    .tuple(int(1, 240, 2, 7, 15, 30, 60), fc.nat(), fc.constantFrom(-1, 0, 0, 1))
    .map(([slot, count, nudge]) => {
      const start = (count % (Math.floor(1439 / slot) + 1)) * slot;
      return [Math.min(1439, Math.max(0, start + nudge)), slot];
    }),
);

/** Keyed by puzzle id. Required for every `clean` puzzle, recommended for the others. */
export const fuzzCases: Partial<Record<string, FuzzCase>> = {
  'shipping-fee': {
    args: fc.tuple(int(0, 1_000_000, 4999, 5000, 5001), fc.option(int(0, 10_000, 1, 599))),
    oracle: (subtotal: number, override: number | null) => override ?? (subtotal < 5000 ? 599 : 0),
  },

  'seat-pricing': {
    args: fc.tuple(int(0, 500, 1, 9, 10, 11, 49, 50, 51)),
    // Full bands have a fixed price. Only the seats in the last band are counted.
    oracle: (seats: number) => {
      if (seats <= 10) return seats * 1200;
      if (seats <= 50) return 12_000 + (seats - 10) * 1000;
      return 52_000 + (seats - 50) * 800;
    },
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

  'split-bill': {
    args: fc.oneof(
      {
        weight: 4,
        arbitrary: fc.tuple(
          fc.oneof(int(0, 60), int(0, 100_000, 1, 19, 20, 21, 99_999)),
          int(1, 20, 2, 3, 7, 19),
        ),
      },
      // The largest bills and the fullest table that the spec allows.
      { weight: 1, arbitrary: fc.tuple(int(99_980, 100_000, 99_999), fc.constant(20)) },
    ),
    // Deals the bill out one cent at a time, around the table.
    oracle: (total: number, people: number) => {
      const shares = Array.from({ length: people }, () => 0);
      for (let cent = 0; cent < total; cent++) shares[cent % people]! += 1;
      return shares;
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

  'invoice-paid': {
    args: invoices,
    // Reads the cents from the digits of each amount, with no arithmetic on dollars.
    oracle: (payments: number[], amountDue: number) => {
      const cents = (amount: number) => Number(amount.toFixed(2).replace('.', ''));
      return payments.reduce((sum, payment) => sum + cents(payment), 0) >= cents(amountDue);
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

  'job-start': {
    args: fc.tuple(int(1, 12, 11), int(0, 59, 1, 30), fc.constantFrom('AM', 'PM')),
    // Walks the day one hour at a time, and reads each hour the way a 12-hour clock shows it.
    oracle: (hour: number, minute: number, period: string) => {
      for (let hour24 = 0; hour24 < 24; hour24++) {
        const shown = hour24 % 12 === 0 ? 12 : hour24 % 12;
        if (shown === hour && (hour24 < 12 ? 'AM' : 'PM') === period) return hour24 * 60 + minute;
      }
      throw new Error('no such time');
    },
  },

  'next-slot': {
    args: slotTimes,
    // Walks from one slot start to the next until it reaches the time.
    oracle: (minute: number, slot: number) => {
      let start = 0;
      while (start < minute) start += slot;
      return start;
    },
  },

  'day-of-year': {
    args: dates,
    oracle: (year: number, month: number, day: number) =>
      (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / DAY_MS + 1,
  },
};
