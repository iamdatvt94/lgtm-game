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

/** Every printable ASCII character, from the space to ~. */
const PRINTABLE = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const LETTERS = PRINTABLE.replace(/[^a-z]/gi, '');

/** A string over the given characters. A short alphabet makes repeats and shared starts likely. */
const stringOf = (alphabet: string, maxLength: number, minLength = 0) =>
  fc.array(fc.constantFrom(...alphabet), { minLength, maxLength }).map((chars) => chars.join(''));

/** Keyed by puzzle id. Required for every `clean` puzzle, recommended for the others. */
export const fuzzCases: Partial<Record<string, FuzzCase>> = {
  'shipping-fee': {
    args: fc.tuple(int(0, 1_000_000, 4999, 5000, 5001), fc.option(int(0, 10_000, 1, 599))),
    oracle: (subtotal: number, override: number | null) => override ?? (subtotal < 5000 ? 599 : 0),
  },

  'badge-initials': {
    args: fc.tuple(
      fc.oneof(
        stringOf('abYZ ', 40),
        stringOf(`${LETTERS} `, 40),
        // The longest name allowed, up to the largest number of words that fits in it.
        stringOf('ab ', 40, 40),
        fc.constantFrom('a '.repeat(20), ' a'.repeat(20), 'a'.repeat(40), ' '.repeat(40)),
      ),
    ),
    // Picks every letter that has no letter in front of it, without cutting the name into words.
    oracle: (name: string) => (name.match(/\b[a-z]/gi) ?? []).join('').toUpperCase(),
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

  'match-count': {
    args: fc.oneof(
      fc.tuple(stringOf('ab', 80), stringOf('ab', 3, 1)),
      fc.tuple(stringOf('abB ', 80), stringOf('abB ', 6, 1)),
      fc.tuple(stringOf(PRINTABLE, 80), stringOf(PRINTABLE, 6, 1)),
      // The longest text allowed, with the shortest and the longest term.
      fc.tuple(stringOf('ab', 80, 80), fc.oneof(stringOf('ab', 1, 1), stringOf('ab', 6, 6))),
      fc.tuple(fc.constant('a'.repeat(80)), fc.constantFrom('a', 'a'.repeat(6))),
    ),
    // Cutting the text at every match leaves one piece more than there are matches.
    oracle: (text: string, term: string) => text.split(term).length - 1,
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

  'tab-completion': {
    args: fc.tuple(
      fc.oneof(
        fc.array(stringOf('ab', 4), { maxLength: 10 }),
        fc
          .tuple(stringOf('abZ -~', 12), fc.array(stringOf('abZ -~', 8), { maxLength: 10 }))
          .map(([stem, endings]) => endings.map((ending) => stem + ending)),
        fc.array(stringOf(PRINTABLE, 20), { maxLength: 10 }),
        // The largest list allowed: 10 names of 20 characters, alike up to the last two or not at all.
        fc
          .tuple(
            stringOf('abZ -~', 18, 18),
            fc.array(stringOf('ab', 2, 2), { minLength: 10, maxLength: 10 }),
          )
          .map(([stem, endings]) => endings.map((ending) => stem + ending)),
        fc.array(stringOf(PRINTABLE, 20, 20), { minLength: 10, maxLength: 10 }),
      ),
    ),
    // Walks along the first name for as long as every name has the same character there.
    oracle: (names: string[]) => {
      const first = names[0] ?? '';
      let length = 0;
      while (length < first.length && names.every((name) => name[length] === first[length])) {
        length++;
      }
      return first.slice(0, length);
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
