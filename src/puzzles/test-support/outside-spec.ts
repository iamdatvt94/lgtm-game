/**
 * Inputs that break exactly one rule of a puzzle's spec, by as little as possible. Keyed by puzzle
 * id and required for every puzzle. They fail the tests when `accepts` lets too much through.
 *
 * Cover both ends of every limit. Wrong types and wrong argument counts are tested for all puzzles
 * already.
 */
export const outsideSpec: Partial<Record<string, readonly string[]>> = {
  'shipping-fee': ['-1, null', '1000001, null', '2500, -1', '2500, 10001'],

  'seat-pricing': ['-1', '501'],

  'quiet-hours': ['-1, 9, 17', '24, 9, 17', '14, -1, 17', '14, 24, 17', '14, 9, -1', '14, 9, 24'],

  'location-count': [
    '[[0, 1]]',
    '[[41, 1]]',
    '[[1, 0]]',
    '[[1, 121]]',
    '[[1]]',
    '[[1, 1, 1]]',
    'Array(51).fill([1, 1])',
  ],

  'split-bill': ['-1, 3', '100001, 3', '1000, 0', '1000, 21'],

  'worst-dip': ['[-1000001]', '[1000001]', 'Array(51).fill(1)'],

  'basket-discount': [
    '[0], 10',
    '[100001], 10',
    'Array(21).fill(100), 10',
    '[1000], -1',
    '[1000], 101',
  ],

  'invoice-paid': [
    '[0.99], 10',
    '[500.01], 10',
    '[1.005], 10',
    'Array(11).fill(1), 10',
    '[5], 0.99',
    '[5], 5000.01',
    '[5], 10.001',
  ],

  'maintenance-windows': [
    '[[-1, 60]]',
    '[[60, 1441]]',
    '[[60, 60]]',
    '[[61, 60]]',
    '[[60]]',
    '[[60, 120, 180]]',
    'Array(21).fill([60, 120])',
  ],

  'rate-limit': [
    '[-1], 2',
    '[3601], 2',
    '[10, 9], 2',
    '[0, 20, 19, 30], 2',
    'Array(31).fill(0), 2',
    '[0], 0',
    '[0], 11',
  ],

  'fewest-boxes': [
    '0, [2, 5]',
    '61, [2, 5]',
    '10, []',
    '10, [1, 2, 3, 4, 5, 6]',
    '10, [0, 5]',
    '10, [2, 61]',
    '10, [2, 2]',
    '10, [2, 5, 2]',
  ],

  'job-start': [
    '0, 30, "AM"',
    '13, 30, "AM"',
    '7, -1, "AM"',
    '7, 60, "AM"',
    '7, 30, "am"',
    '7, 30, "pm"',
    '7, 30, "AM "',
  ],

  'next-slot': ['-1, 15', '1440, 15', '130, 0', '130, 241'],

  'day-of-year': [
    '1999, 6, 15',
    '2200, 6, 15',
    '2024, 0, 15',
    '2024, 13, 15',
    '2024, 6, 0',
    '2024, 1, 32',
    '2024, 6, 31',
    '2024, 2, 30',
    '2023, 2, 29',
    '2100, 2, 29',
  ],

  'permission-flags': ['-1, 5', '256, 5', '13, -1', '13, 256'],

  'user-settings': [
    '{ alerts: { email: true, sms: false } }, {}',
    '{ dark: false, alerts: { email: true } }, {}',
    '{ dark: false, alerts: { sms: false } }, {}',
    '{ dark: false }, {}',
    '{ dark: false, alerts: {} }, {}',
    '{ dark: false, alerts: { email: true, sms: false }, beta: true }, {}',
    '{ dark: false, alerts: { email: true, sms: false, push: true } }, {}',
    '{ alerts: { email: true, sms: false }, dark: false }, {}',
    '{ dark: false, alerts: { sms: false, email: true } }, {}',
    '{ dark: 0, alerts: { email: true, sms: false } }, {}',
    '{ dark: false, alerts: { email: "true", sms: false } }, {}',
    '{ dark: false, alerts: { email: true, sms: false } }, { beta: true }',
    '{ dark: false, alerts: { email: true, sms: false } }, { alerts: { push: true } }',
    '{ dark: false, alerts: { email: true, sms: false } }, { alerts: { sms: true, email: true } }',
    '{ dark: false, alerts: { email: true, sms: false } }, { alerts: {}, dark: true }',
    '{ dark: false, alerts: { email: true, sms: false } }, { dark: 1 }',
    '{ dark: false, alerts: { email: true, sms: false } }, { alerts: { sms: null } }',
    '{ dark: false, alerts: { email: true, sms: false } }, { alerts: true }',
    '{ dark: false, alerts: { email: true, sms: false } }, { alerts: [] }',
    '{ dark: false, alerts: { email: true, sms: false } }, { email: true }',
    '{ dark: false, alerts: { email: true, sms: false } }, null',
    '{ dark: false, alerts: { email: true, sms: false } }, []',
  ],

  'role-table': [
    '"", "view"',
    '"viewer", ""',
    '"x".repeat(21), "view"',
    '"viewer", "x".repeat(21)',
    '"Viewer", "view"',
    '"viewer", "View"',
    '"viewer2", "view"',
    '"viewer", "view-all"',
    '"view er", "view"',
    '"viewer", " view"',
    '"viewer", "view.all"',
    '"viewer", ["view"]',
  ],

  'closest-departures': ['[-1, 600]', '[600, 1440]', '[600]', 'Array(21).fill(600)'],

  'leaderboard-page': [
    '[-1], 1, 3',
    '[10000], 1, 3',
    'Array(31).fill(500), 1, 3',
    '[500], 0, 3',
    '[500], 11, 3',
    '[500], 1, 0',
    '[500], 1, 11',
  ],

  'sorted-insert': [
    '[-1], 5',
    '[1001], 5',
    '[5, 4], 5',
    '[1, 5, 4, 9], 5',
    'Array(21).fill(5), 5',
    '[5], -1',
    '[5], 1001',
  ],

  'seat-map': [
    '0, 4, []',
    '7, 4, []',
    '2, 0, []',
    '2, 9, []',
    '2, 4, [[-1, 1]]',
    '2, 4, [[2, 1]]',
    '2, 4, [[0, -1]]',
    '2, 4, [[0, 4]]',
    '2, 4, [[0]]',
    '2, 4, [[0, 1, 1]]',
    '2, 4, Array(11).fill([0, 1])',
  ],

  'booking-overlap': [
    '[0, 8], [6, 10]',
    '[3, 366], [6, 10]',
    '[3, 8], [0, 10]',
    '[3, 8], [6, 366]',
    '[8, 8], [6, 10]',
    '[9, 8], [6, 10]',
    '[3, 8], [10, 10]',
    '[3, 8], [11, 10]',
    '[3], [6, 10]',
    '[3, 8, 9], [6, 10]',
    '[3, 8], [6]',
    '[3, 8], [6, 10, 12]',
  ],

  'fill-order': [
    '{ tent: -1 }, []',
    '{ tent: 101 }, []',
    '{ a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1 }, []',
    '{ "": 1 }, []',
    '{ abcdefghi: 1 }, []',
    '{ Tent: 1 }, []',
    '{ tent2: 1 }, []',
    'new Map([["tent", 4]]), []',
    '{ tent: 4 }, [["tent", 0]]',
    '{ tent: 100 }, [["tent", 101]]',
    '{ tent: 4 }, Array(7).fill(["tent", 1])',
    '{ tent: 4 }, [["", 1]]',
    '{ tent: 4 }, [["abcdefghi", 1]]',
    '{ tent: 4 }, [["Tent", 1]]',
    '{ tent: 4 }, [["tent2", 1]]',
    '{ tent: 4 }, [["tent"]]',
    '{ tent: 4 }, [["tent", 1, 1]]',
  ],

  'badge-initials': [
    '"a".repeat(41)',
    '"Ada@Lovelace"',
    '"Ada[Lovelace"',
    '"Ada`Lovelace"',
    '"Ada{Lovelace"',
    '"Ada-Lovelace"',
    '"Ada Lovelace 2"',
    '"Ada\\tLovelace"',
    '"Ada\\u00a0Lovelace"',
    '"Zo\\u00eb Bell"',
  ],

  'match-count': [
    '"a".repeat(81), "a"',
    '"abc", ""',
    '"abc", "a".repeat(7)',
    '"a\\x1fb", "a"',
    '"a\\x7fb", "a"',
    '"caf\\u00e9", "a"',
    '"abc", "\\x1f"',
    '"abc", "\\x7f"',
    '"abc", "\\u00e9"',
  ],

  'tab-completion': [
    'Array(11).fill("a")',
    '["a".repeat(21)]',
    '["ab", "a\\x1f"]',
    '["ab", "a\\x7f"]',
    '["ab", "caf\\u00e9"]',
  ],
};
