/**
 * Inputs that break exactly one rule of a puzzle's spec, by as little as possible. Keyed by puzzle
 * id and required for every puzzle. They fail the tests when `accepts` lets too much through.
 *
 * Cover both ends of every limit. Wrong types and wrong argument counts are tested for all puzzles
 * already.
 */
export const outsideSpec: Partial<Record<string, readonly string[]>> = {
  'shipping-fee': ['-1, null', '1000001, null', '2500, -1', '2500, 10001'],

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

  'match-count': [
    '"a".repeat(81), "a"',
    '"abc", ""',
    '"abc", "a".repeat(21)',
    '"a\\x1fb", "a"',
    '"a\\x7fb", "a"',
    '"caf\\u00e9", "a"',
    '"abc", "\\x1f"',
    '"abc", "\\x7f"',
    '"abc", "\\u00e9"',
  ],

  'worst-dip': ['[-1000001]', '[1000001]', 'Array(51).fill(1)'],

  'tab-completion': [
    'Array(11).fill("a")',
    '["a".repeat(21)]',
    '["ab", "a\\x1f"]',
    '["ab", "a\\x7f"]',
    '["ab", "caf\\u00e9"]',
  ],

  'basket-discount': [
    '[0], 10',
    '[100001], 10',
    'Array(21).fill(100), 10',
    '[1000], -1',
    '[1000], 101',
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
};
