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

const flag = fc.boolean();

/** Every word the role rules use, names that built-in objects use, and names nobody defined. */
const memberName = fc.oneof(
  fc.constantFrom('viewer', 'editor', 'owner'),
  fc.constantFrom('view', 'comment', 'edit', 'invite', 'close_workspace'),
  fc.constantFrom(
    ...[Object.prototype, Object, Function.prototype]
      .flatMap((holder) => Object.getOwnPropertyNames(holder))
      .filter((name) => /^[a-z_]{1,20}$/.test(name)),
  ),
  fc.constantFrom('a', '_', 'views', 'vie', 'owners', 'x'.repeat(20), '_'.repeat(20)),
  fc.string({
    unit: fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz_'),
    minLength: 1,
    maxLength: 20,
  }),
);

/** Sets of permissions: any, none, all, a single one, and all but one. */
const permissionSet = fc.oneof(
  fc.integer({ min: 0, max: 255 }),
  fc.constantFrom(0, 255),
  fc.constantFrom(1, 2, 4, 8, 16, 32, 64, 128),
  fc.constantFrom(254, 253, 251, 247, 239, 223, 191, 127),
);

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

  'permission-flags': {
    args: fc.oneof(
      fc.tuple(permissionSet, permissionSet),
      // A user who holds all, some or none of what is needed, with or without extras.
      fc
        .tuple(permissionSet, permissionSet, permissionSet)
        .map(([need, drop, extra]) => [(need & ~drop) | extra, need]),
      permissionSet.map((same) => [same, same]),
    ),
    // Reads the binary digits as text, so that no arithmetic on bits is shared with the puzzle.
    oracle: (have: number, need: number) => {
      const held = have.toString(2).padStart(8, '0');
      const needed = need.toString(2).padStart(8, '0');
      return [...needed].every((digit, i) => digit === '0' || held[i] === '1');
    },
  },

  'user-settings': {
    args: fc.tuple(
      fc.tuple(flag, flag, flag).map(([dark, email, sms]) => ({ dark, alerts: { email, sms } })),
      fc
        .tuple(fc.option(flag), fc.option(fc.tuple(fc.option(flag), fc.option(flag))))
        .map(([dark, alerts]) => ({
          ...(dark !== null && { dark }),
          ...(alerts && {
            alerts: {
              ...(alerts[0] !== null && { email: alerts[0] }),
              ...(alerts[1] !== null && { sms: alerts[1] }),
            },
          }),
        })),
    ),
    // Names each of the three settings in turn, where the puzzle loops over keys.
    oracle: (
      defaults: { dark: boolean; alerts: { email: boolean; sms: boolean } },
      user: { dark?: boolean; alerts?: { email?: boolean; sms?: boolean } },
    ) => ({
      dark: 'dark' in user ? user.dark : defaults.dark,
      alerts: {
        email: user.alerts && 'email' in user.alerts ? user.alerts.email : defaults.alerts.email,
        sms: user.alerts && 'sms' in user.alerts ? user.alerts.sms : defaults.alerts.sms,
      },
    }),
  },

  'role-table': {
    args: fc.tuple(memberName, memberName),
    oracle: (role: string, action: string) =>
      new Set([
        'viewer view',
        'editor view',
        'editor comment',
        'editor edit',
        'owner view',
        'owner comment',
        'owner edit',
        'owner invite',
        'owner close_workspace',
      ]).has(`${role} ${action}`),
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
};
