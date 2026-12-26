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

  'location-count': {
    args: fc.tuple(
      fc.array(fc.tuple(int(1, 40, 2, 3), int(1, 120, 2, 99, 100, 101)), { maxLength: 50 }),
    ),
    oracle: (scans: number[][]) => new Set(scans.map((scan) => scan.join('/'))).size,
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
