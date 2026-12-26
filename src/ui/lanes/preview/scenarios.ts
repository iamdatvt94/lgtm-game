import { dial, marks, pile, timeline, token, units, type Drawing } from '../../../drawings';
import type { Outcome } from '../../../engine/types';
import type { LanesResult } from '../model';

/** Fixed results, as the sandbox would return them. Each one shows a state of the lanes. */
export interface Scenario {
  title: string;
  names: string[];
  result: LanesResult;
  drawing?: Drawing;
}

const LIMIT: Drawing = {
  input: (times, limit) => timeline(times, { unit: 's', ruler: 60, aside: `limit ${limit}` }),
  output: (allowed) => marks(allowed, { yes: 'allowed', no: 'refused', each: 'request' }),
};
const BOXES: Drawing = {
  input: (items, sizes) => units(items, sizes, { unit: 'items', container: 'box sizes' }),
  output: (count) => (count === -1 ? token('No exact fit (-1)') : pile(count, 'box', 'boxes')),
};
const HOURS: Drawing = {
  input: (hour, start, end) =>
    dial(24, [
      { at: hour, label: 'hour', hand: true },
      { at: start, label: 'start' },
      { at: end, label: 'end' },
    ]),
  output: (quiet) => token(String(quiet), quiet ? 'bell-off' : 'bell'),
};
/** A careless drawing: every result looks the same. */
const BLIND: Drawing = { output: () => token('done') };

const returned = (value: string, args: string): Outcome => ({
  type: 'return',
  value,
  args: `[${args}]`,
});
const same = (input: string, value: string): LanesResult => ({
  kind: 'same',
  input,
  expected: returned(value, input),
});
const different = (input: string, old: string | Outcome, now: string | Outcome): LanesResult => {
  const outcome = (value: string | Outcome) =>
    typeof value === 'string' ? returned(value, input) : value;
  return { kind: 'different', input, expected: outcome(old), actual: outcome(now) };
};
const throws = (message: string): Outcome => ({ type: 'throw', message });
const list = (count: number, item: (index: number) => unknown) =>
  `[${Array.from({ length: count }, (_, index) => item(index)).join(', ')}]`;

const LONG = 'abcdefghij'.repeat(18);

export const SCENARIOS: Record<string, Scenario> = {
  'marks-split': {
    title: 'Marks part at request 4',
    names: ['times', 'limit'],
    drawing: LIMIT,
    result: different(
      '[0, 50, 60, 70], 2',
      '[true, true, true, false]',
      '[true, true, true, true]',
    ),
  },
  'marks-match': {
    title: 'Marks match',
    names: ['times', 'limit'],
    drawing: LIMIT,
    result: same('[0, 10, 20, 90], 2', '[true, true, false, true]'),
  },
  'value-split': {
    title: 'One value',
    names: ['prices', 'percentOff'],
    result: different('[5, 5], 10', '9', '8'),
  },
  'value-match': {
    title: 'One value, match',
    names: ['prices', 'percentOff'],
    result: same('[1000, 2500], 10', '3150'),
  },
  'list-split': {
    title: 'List',
    names: ['windows'],
    result: different(
      '[[60, 120], [120, 150], [300, 360]]',
      '[[60, 150], [300, 360]]',
      '[[60, 120], [120, 150], [300, 360]]',
    ),
  },
  'list-shorter': {
    title: 'The new list ends early',
    names: ['scores'],
    result: different('[3, 1, 2]', '[1, 2, 3]', '[1, 2]'),
  },
  'one-item': {
    title: 'A list of one item and the item',
    names: ['value'],
    result: different('5', '[5]', '5'),
  },
  'pile-split': {
    title: 'A count of things',
    names: ['items', 'sizes'],
    drawing: BOXES,
    result: different('6, [1, 3, 4]', '2', '3'),
  },
  'pile-full': {
    title: 'Many things',
    names: ['items', 'sizes'],
    drawing: BOXES,
    result: different('60, [1, 60, 24, 7, 35, 2]', '59', '60'),
  },
  'dial-split': {
    title: 'Hours',
    names: ['hour', 'start', 'end'],
    drawing: HOURS,
    result: different('6, 22, 6', 'false', 'true'),
  },
  'dial-equal': {
    title: 'Start and end at the same hour',
    names: ['hour', 'start', 'end'],
    drawing: HOURS,
    result: same('14, 9, 9', 'false'),
  },
  throws: {
    title: 'Throws',
    names: ['balances'],
    result: different('[3, 1]', '2', throws('i is not defined')),
  },
  'list-throws': {
    title: 'A list, then an error',
    names: ['times', 'limit'],
    drawing: LIMIT,
    result: different(
      '[0, 5], 1',
      '[true, false]',
      throws("Cannot read properties of undefined (reading 'length')"),
    ),
  },
  'both-throw': {
    title: 'Both throw',
    names: ['balances'],
    result: { kind: 'same', input: '[]', expected: throws('The list is empty') },
  },
  timeout: {
    title: 'Never finishes',
    names: ['balances'],
    result: different('[3, 1]', '2', { type: 'timeout' }),
  },
  'input-changed': {
    title: 'Changes its input',
    names: ['balances'],
    result: different('[3, 1]', '2', returned('2', '[1, 3]')),
  },
  'many-split': {
    title: '60 requests, part at 41',
    names: ['times', 'limit'],
    drawing: LIMIT,
    result: different(
      `${list(60, (i) => i * 9)}, 4`,
      list(60, (i) => i % 9 < 4),
      list(60, (i) => i % 9 < 4 !== i >= 40),
    ),
  },
  'thirty-match': {
    title: '30 requests, match',
    names: ['times', 'limit'],
    drawing: LIMIT,
    result: same(
      `${list(30, (i) => i * 120)}, 4`,
      list(30, (i) => i % 9 < 4),
    ),
  },
  'long-list': {
    title: 'A list wider than the paper, part at 11',
    names: ['names'],
    result: different(
      list(12, (i) => `"name-${i}"`),
      list(12, (i) => `"name-${i}"`),
      list(12, (i) => (i === 10 ? '"other-10"' : `"name-${i}"`)),
    ),
  },
  'long-text': {
    title: 'Long text, part near the end',
    names: ['text'],
    result: different('"x"', `"${LONG}old end"`, `"${LONG}new end"`),
  },
  'long-list-match': {
    title: 'A list wider than the paper, match',
    names: ['names'],
    result: same(
      list(12, (i) => `"name-${i}"`),
      list(12, (i) => `"name-${i}"`),
    ),
  },
  'long-text-match': {
    title: 'Long text, match',
    names: ['text'],
    result: same('"x"', `"${LONG}old end"`),
  },
  'very-long': {
    title: 'Part after the 200 characters of a drawing',
    names: ['text'],
    result: different('"x"', `"${LONG}${LONG}1"`, `"${LONG}${LONG}2"`),
  },
  strange: {
    title: 'Invisible: a no-break space',
    names: ['name'],
    result: different('"a b"', '"a b"', '"a\u00a0b"'),
  },
  lookalike: {
    title: 'Looks the same: Latin and Cyrillic a',
    names: ['name'],
    result: different('"ada"', '["ada", "eve"]', '["\u0430da", "eve"]'),
  },
  hostile: {
    title: 'Markup, bidi and stacked marks',
    names: ['name'],
    result: same(
      '"<img src=x onerror=alert(1)>"',
      '"<img src=x onerror=alert(1)> \u202e\u05d0\u05d1 Z\u0300\u0301\u0302\u0303 \ud83d\udc4d\ud83c\udffd"',
    ),
  },
  blind: {
    title: 'A drawing that hides the difference',
    names: ['value'],
    drawing: BLIND,
    result: different('1', '1', '-0'),
  },
  'equal-prints': {
    title: 'The automatic prints are equal, the results are not',
    names: ['times', 'limit'],
    result: different(
      `[0, 50, ${'55, '.repeat(26)}60, 61], 2`,
      list(30, (i) => i < 2 || i === 28),
      list(30, (i) => i < 2 || i >= 28),
    ),
  },
  junk: {
    title: 'A drawing that returns junk',
    names: ['value'],
    drawing: {
      input: () => ({ kind: 'timeline', at: [NaN, 'x'], unit: null }) as never,
      output: () => ({ kind: 'marks', items: [null] }) as never,
    },
    result: different('1', '[1, 2]', '[1, 3]'),
  },
  empty: {
    title: 'Empty list',
    names: ['times', 'limit'],
    drawing: LIMIT,
    result: same('[], 2', '[]'),
  },
  negative: {
    title: 'Below zero',
    names: ['balances'],
    result: different('[-100, 80, -20, 0, 1000000]', '100', '0'),
  },
  settings: {
    title: 'An object',
    names: ['settings', 'patch'],
    result: different(
      '{ alerts: { email: true, sms: false }, theme: "dark" }, { alerts: { sms: true } }',
      '{ alerts: { email: true, sms: true }, theme: "dark" }',
      '{ alerts: { sms: true }, theme: "dark" }',
    ),
  },
};
