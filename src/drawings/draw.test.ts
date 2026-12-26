import * as fc from 'fast-check';
import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadQuickJS } from '../engine/quickjs';
import { judge } from '../engine/sandbox';
import { puzzles } from '../puzzles';
import {
  bars,
  dial,
  drawInput,
  drawOutput,
  marks,
  parseArgs,
  pile,
  show,
  spans,
  timeline,
  token,
  units,
  visible,
  type Drawing,
  type Print,
  type Sketch,
} from './index';

let quickjs: QuickJSWASMModule;
beforeAll(async () => {
  quickjs = await loadQuickJS();
});

const auto = (input: string, ...names: string[]) =>
  drawInput(undefined, parseArgs(input) ?? [], names);
const returned = (value: string) => drawOutput(undefined, { type: 'return', value });

/** A sketch in one line, for the table of all puzzles. */
function describeSketch(sketch: Sketch | null): string {
  if (sketch?.kind === 'bars') return `bars ${sketch.values.join(' ')} | ${sketch.aside ?? ''}`;
  if (sketch?.kind !== 'cells') return 'nothing';
  return sketch.rows.map((row) => `${row.name}: ${row.items.join(' ; ')}`).join(' | ');
}

describe('the automatic drawing', () => {
  it('draws the example of every puzzle', () => {
    const drawn = puzzles.map(({ id, exampleInput, params }) => {
      const args = parseArgs(exampleInput)!;
      return `${id} > ${describeSketch(
        drawInput(
          undefined,
          args,
          params.map((p) => p.name),
        ),
      )}`;
    });
    expect(drawn.sort()).toMatchInlineSnapshot(`
      [
        "badge-initials > name: "grace brewster hopper"",
        "basket-discount > bars 1000 2500 | percentOff 10",
        "booking-overlap > a: 3 ; 8 | b: 6 ; 10",
        "closest-departures > bars 540 615 480 600 | ",
        "day-of-year > year: 2024 | month: 3 | day: 1",
        "fewest-boxes > items: 10 | sizes: 2 ; 5",
        "fill-order > stock: tent: 4 ; stove: 2 | lines: ["tent", 1] ; ["stove", 2]",
        "invoice-paid > bars 12.5 30.25 | amountDue 40",
        "job-start > hour: 7 | minute: 30 | period: "AM"",
        "leaderboard-page > scores: 980 ; 870 ; 870 ; 640 ; 500 ; 320 ; 150 | page: 2 | pageSize: 3",
        "location-count > scans: [3, 14] ; [3, 15] ; [3, 14]",
        "maintenance-windows > windows: [60, 120] ; [90, 150] ; [300, 360]",
        "match-count > text: "the cat sat on the mat" | term: "at"",
        "next-slot > minute: 130 | slot: 15",
        "permission-flags > have: 13 | need: 5",
        "quiet-hours > hour: 14 | start: 9 | end: 17",
        "rate-limit > bars 0 10 20 90 | limit 2",
        "role-table > role: "editor" | action: "comment"",
        "seat-map > rows: 2 | seatsPerRow: 4 | taken: [0, 1] ; [1, 1]",
        "seat-pricing > seats: 8",
        "shipping-fee > subtotal: 2500 | override: 300",
        "sorted-insert > bars 120 250 310 400 | value 300",
        "split-bill > total: 1000 | people: 3",
        "tab-completion > names: "checkout" ; "cherry-pick" ; "check-ignore"",
        "user-settings > defaults: dark: false ; alerts.email: true ; alerts.sms: false | user: alerts.email: false ; alerts.sms: true",
        "worst-dip > bars 100 80 120 90 | ",
      ]
    `);
  });

  it('prints the result of every puzzle, for its example and its breaking input', () => {
    const printed = puzzles.flatMap((puzzle) =>
      [puzzle.exampleInput, puzzle.breakingInput].flatMap((input) => {
        if (input === undefined) return [];
        // A drawing of the input the sandbox read back must be the one drawn while typing.
        const result = judge(quickjs, { ...puzzle, input });
        if (result.kind === 'invalid') throw new Error(result.reason);
        expect(parseArgs(result.input)).toEqual(parseArgs(input));
        const lanes = [result.expected, ...(result.kind === 'different' ? [result.actual] : [])];
        return `${puzzle.id} > ${lanes
          .map((lane) => drawOutput(undefined, lane))
          .map((print) =>
            'items' in print ? print.items.map(({ text }) => text).join(' ; ') : `= ${print.text}`,
          )
          .join(' | ')}`;
      }),
    );
    expect(printed.sort()).toMatchInlineSnapshot(`
      [
        "badge-initials > = "AL" | = Throws TypeError: cannot read property 'toUpperCase' of undefined",
        "badge-initials > = "GBH"",
        "basket-discount > = 3150",
        "basket-discount > = 9 | = 8",
        "booking-overlap > = true",
        "closest-departures > = 1 | = -1",
        "closest-departures > = 15",
        "day-of-year > = 60 | = 61",
        "day-of-year > = 61",
        "fewest-boxes > = 2",
        "fewest-boxes > = 2 | = 3",
        "fill-order > = { tent: 3, stove: 0 }",
        "fill-order > = { tent: 4, stove: 2 } | = { tent: 3, stove: 2 }",
        "invoice-paid > = true",
        "invoice-paid > = true | = false",
        "job-start > = 30 | = 750",
        "job-start > = 450",
        "leaderboard-page > 2 | 2",
        "leaderboard-page > 640 ; 500 ; 320",
        "location-count > = 2",
        "location-count > = 2 | = 1",
        "maintenance-windows > [60, 150] ; [300, 360]",
        "match-count > = 1 | = Throws SyntaxError: nothing to repeat",
        "match-count > = 3",
        "next-slot > = 135",
        "permission-flags > = true",
        "quiet-hours > = true",
        "rate-limit > true ; true ; false ; true",
        "rate-limit > true ; true ; true ; false | true ; true ; true ; true",
        "role-table > = false | = true",
        "role-table > = true",
        "seat-map > [0, 1, 0, 0] ; [0, 0, 0, 0] | [0, 1, 0, 0] ; [0, 1, 0, 0]",
        "seat-map > [0, 1, 0, 0] ; [0, 1, 0, 0]",
        "seat-pricing > = 13000 | = 11000",
        "seat-pricing > = 9600",
        "shipping-fee > = 0 | = 599",
        "shipping-fee > = 300",
        "sorted-insert > = 2",
        "split-bill > 334 ; 333 ; 333",
        "tab-completion > = "che"",
        "user-settings > = { dark: false, alerts: { email: false, sms: true } }",
        "user-settings > = { dark: false, alerts: { email: true, sms: true } } | = { dark: false, alerts: { sms: true } }",
        "worst-dip > = 30",
      ]
    `);
  });

  it.each<[string, Sketch | null]>([
    ['', null],
    ['1,2,3,4,5,6,7,8,9', null],
    ['[]', { kind: 'cells', rows: [{ name: 'a', items: ['[]'] }] }],
    ['[5]', { kind: 'cells', rows: [{ name: 'a', items: ['[5]'] }] }],
    ['{}', { kind: 'cells', rows: [{ name: 'a', items: ['{}'] }] }],
    ['""', { kind: 'cells', rows: [{ name: 'a', items: ['""'] }] }],
    ['[1, NaN]', { kind: 'cells', rows: [{ name: 'a', items: ['1', 'NaN'] }] }],
    ['[-0, 1]', { kind: 'cells', rows: [{ name: 'a', items: ['-0', '1'] }] }],
    ['[1e300, 1]', { kind: 'cells', rows: [{ name: 'a', items: ['1e+300', '1'] }] }],
    ['[-5, 3], undefined', { kind: 'bars', values: [-5, 3], aside: 'b undefined' }],
    [
      '1, 2, "x"',
      {
        kind: 'cells',
        rows: [
          { name: 'a', items: ['1'] },
          { name: 'b', items: ['2'] },
          { name: 'extra 3', items: ['"x"'] },
        ],
      },
    ],
    [
      '{ a: { "b.c": 1, d: {} }, "e f": { g: [1, 2] } }',
      {
        kind: 'cells',
        rows: [{ name: 'a', items: ['a["b.c"]: 1', 'a.d: {}', '["e f"].g: [1, 2]'] }],
      },
    ],
  ])('draws %j', (input, sketch) => {
    expect(auto(input, 'a', 'b')).toEqual(sketch);
  });

  it('keeps huge input small', () => {
    const list = auto(`[${'1,'.repeat(900)}]`, 'a');
    expect(list).toEqual({
      kind: 'cells',
      rows: [{ name: 'a', items: [expect.stringMatching(/^\[1, 1, .*…$/)] }],
    });
    expect(JSON.stringify(auto(`"${'x'.repeat(1_900)}"`, 'a')).length).toBeLessThan(300);
    // A cut never leaves half of a character pair behind.
    expect(token(`${'x'.repeat(199)}\u{1f600}`)).toEqual(token(`${'x'.repeat(199)}\u{1f600}!`));
    expect(token(`${'x'.repeat(199)}\u{1f600}`)).toEqual({
      kind: 'token',
      text: `${'x'.repeat(199)}…`,
    });
  });

  it.each([
    ['undefined', { kind: 'token', text: 'undefined' }],
    ['NaN', { kind: 'token', text: 'NaN' }],
    ['-0', { kind: 'token', text: '-0' }],
    ['[]', { kind: 'token', text: '[]' }],
    ['"a"', { kind: 'token', text: '"a"' }],
    ['10n', { kind: 'token', text: '10n' }],
    ['new Map([["a", 1]])', { kind: 'token', text: 'new Map([["a", 1]])' }],
    ['{ a: [1] }', { kind: 'token', text: '{ a: [1] }' }],
    ['[1, [2]]', { kind: 'list', items: [{ text: '1' }, { text: '[2]' }] }],
  ])('prints %j', (value, print) => {
    expect(returned(value)).toEqual(print);
  });

  it('prints a list only while its cells stay readable', () => {
    expect(returned(`[${Array(12).fill(1).join(', ')}]`).kind).toBe('list');
    expect(returned(`[${Array(13).fill(1).join(', ')}]`).kind).toBe('token');
    expect(returned(`"${'x'.repeat(50_000)}"`)).toEqual({
      kind: 'token',
      text: `"${'x'.repeat(199)}…`,
    });
  });

  it('keeps list items whole, so that the first difference is the right one', () => {
    const long = 'x'.repeat(250);
    const texts = ['a', 'b'].map((end) => {
      const print = returned(`["${long}${end}", "${end}"]`);
      return print.kind === 'list' ? print.items.map(({ text }) => text) : [];
    });
    expect(texts).toEqual([
      [`"${long}a"`, '"a"'],
      [`"${long}b"`, '"b"'],
    ]);
  });

  it('prints the text of the sandbox when it is not one plain value', () => {
    // The sandbox writes one value, so the parser must never pick one of several, or none.
    for (const value of ['1, 2', '', '{ ["__proto__"]: 1 }', '5n']) {
      expect(returned(value)).toEqual({ kind: 'token', text: value });
    }
  });

  it('cuts a long aside', () => {
    const aside = `limit "${'x'.repeat(193)}…`;
    expect(auto(`[1, 2], "${'x'.repeat(300)}"`, 'a', 'limit')).toMatchObject({
      kind: 'bars',
      aside,
    });
    expect(bars([1], { aside: 'x'.repeat(201) })).toMatchObject({ aside: `${'x'.repeat(200)}…` });
  });

  it('writes hidden characters as escapes, before it cuts', () => {
    expect(visible('a\u202eb\n\u2028\u2029\u200b\x7f\u{e0001} é \u{1f600}')).toBe(
      'a\\u202eb\\u000a\\u2028\\u2029\\u200b\\u007f\\udb40\\udc01 é \u{1f600}',
    );
    expect(token('\u202e'.repeat(100))).toEqual({
      kind: 'token',
      text: `${'\\u202e'.repeat(34).slice(0, 200)}…`,
    });
    expect(returned('["\u202e"]')).toEqual({ kind: 'list', items: [{ text: '"\\u202e"' }] });
    expect(auto('"\u202e"', 'a')).toMatchObject({ rows: [{ items: ['"\\u202e"'] }] });
  });

  it('prints calls that failed', () => {
    expect(drawOutput(undefined, { type: 'throw', message: 'TypeError: no' })).toEqual({
      kind: 'token',
      text: 'Throws TypeError: no',
      icon: 'problem',
    });
    expect(drawOutput(undefined, { type: 'timeout' })).toEqual({
      kind: 'token',
      text: 'Never finishes',
      icon: 'problem',
    });
  });
});

describe('a drawing of a puzzle', () => {
  it('is used when it draws, and replaced when it cannot', () => {
    const drawing: Drawing = {
      input: (list) => spans(list),
      output: (count) => pile(count, 'box', 'boxes'),
    };
    expect(drawInput(drawing, [[[1, 2]]], ['a'])).toEqual({ kind: 'spans', list: [[1, 2]] });
    expect(drawInput(drawing, [[[2, 1]]], ['a'])?.kind).toBe('cells');
    expect(drawOutput(drawing, { type: 'return', value: '1' })).toEqual({
      kind: 'token',
      text: '1 box',
      pile: 1,
    });
    expect(drawOutput(drawing, { type: 'return', value: '-1' })).toEqual({
      kind: 'token',
      text: '-1',
    });
  });

  const long = 'x'.repeat(5_000);
  it.each<[string, unknown]>([
    ['an empty object', {}],
    ['text', 'bars'],
    ['a number', 7],
    ['an unknown kind', { kind: 'pie', values: [1] }],
    ['a promise', Promise.resolve({ kind: 'bars', values: [1] })],
    ['100,000 bars', { kind: 'bars', values: Array(100_000).fill(1) }],
    ['bars without values', { kind: 'bars' }],
    ['holes', { kind: 'bars', values: Array(3) }],
    ['a wrong aside', { kind: 'bars', values: [1], aside: 5 }],
    ['a ruler without a length', { kind: 'timeline', at: [1], unit: 's', ruler: NaN }],
    ['a clock without end', { kind: 'dial', of: Infinity, marks: [{ at: 1, label: 'a' }] }],
    ['a mark without a label', { kind: 'dial', of: 24, marks: [{ at: 1 }] }],
    ['too many things', { kind: 'units', count: 1e9, sizes: [1], unit: 'a', container: 'b' }],
    ['too many rows', { kind: 'cells', rows: Array(9).fill({ name: 'a', items: ['1'] }) }],
    ['a row without cells', { kind: 'cells', rows: [{ name: 'a' }] }],
    ['a huge pile', { kind: 'token', text: 'a', pile: 1e9 }],
    ['huge text', { kind: 'token', text: long }],
    ['a list of numbers', { kind: 'list', items: [1, 2] }],
    ['a huge item', { kind: 'list', items: [{ text: long }] }],
    ['100,000 marks', { kind: 'marks', items: Array(100_000).fill({ on: true, text: '' }) }],
  ])('is replaced when it returns %s', (_, result) => {
    const drawing = { input: () => result, output: () => result } as unknown as Drawing;
    expect(drawInput(drawing, [[3, 1]], ['a'])).toEqual({ kind: 'bars', values: [3, 1] });
    expect(drawOutput(drawing, { type: 'return', value: '[3, 1]' })).toEqual({
      kind: 'list',
      items: [{ text: '3' }, { text: '1' }],
    });
  });

  it('is kept as it is when it is sound', () => {
    const sketches: Sketch[] = [
      { kind: 'timeline', at: [0, 5], unit: 's', ruler: 60, aside: 'limit 2' },
      { kind: 'bars', values: [1] },
      { kind: 'spans', list: [[1, 2]] },
      { kind: 'dial', of: 24, marks: [{ at: 1, label: 'hour', hand: true }] },
      { kind: 'units', count: 10, sizes: [2, 5], unit: 'items', container: 'boxes' },
      { kind: 'cells', rows: [{ name: 'a', items: ['1', '2'] }] },
    ];
    for (const sketch of sketches)
      expect(drawInput({ input: () => sketch }, [1], [])).toEqual(sketch);
    const prints: Print[] = [
      { kind: 'marks', items: [{ on: true, text: 'true' }], yes: 'y', no: 'n', each: 'item' },
      { kind: 'list', items: [{ text: 'a' }] },
      { kind: 'token', text: 'quiet', icon: 'bell-off' },
      { kind: 'token', text: '0 boxes', pile: 0 },
    ];
    for (const print of prints) {
      expect(drawOutput({ output: () => print }, { type: 'return', value: '1' })).toEqual(print);
    }
  });

  it('can neither stop the game nor change the automatic drawing', () => {
    const drawing: Drawing = {
      input: (list) => {
        (list as number[]).sort((a, b) => a - b);
        throw new Error();
      },
      output: (list) => {
        (list as number[]).pop();
        return null;
      },
    };
    expect(drawInput(drawing, [[3, 1]], ['a'])).toEqual({ kind: 'bars', values: [3, 1] });
    expect(drawOutput(drawing, { type: 'return', value: '[3, 1]' })).toEqual({
      kind: 'list',
      items: [{ text: '3' }, { text: '1' }],
    });
  });
});

describe('the helpers', () => {
  it('return plain data', () => {
    const at = [0, 10];
    expect(timeline(at, { unit: 's', ruler: 60, aside: 'limit 2' })).toEqual({
      kind: 'timeline',
      at,
      unit: 's',
      ruler: 60,
      aside: 'limit 2',
    });
    const hours = [{ at: 23, label: 'hour', hand: true }];
    expect(dial(24, hours)).toEqual({ kind: 'dial', of: 24, marks: hours });
    expect(units(10, [2, 5], { unit: 'items', container: 'box sizes' })).toEqual({
      kind: 'units',
      count: 10,
      sizes: [2, 5],
      unit: 'items',
      container: 'box sizes',
    });
    const names = { yes: 'allowed', no: 'refused', each: 'request' };
    expect(marks([true, false], names)).toEqual({
      kind: 'marks',
      items: [
        { on: true, text: 'true' },
        { on: false, text: 'false' },
      ],
      ...names,
    });
    expect(token('quiet', 'bell-off')).toEqual({ kind: 'token', text: 'quiet', icon: 'bell-off' });
    expect(pile(75, 'box', 'boxes')).toEqual({ kind: 'token', text: '75 boxes' });
  });

  it('give null for what they cannot draw', () => {
    const options = { unit: '', container: '' };
    for (const value of [
      undefined,
      null,
      5,
      'ab',
      {},
      [],
      [1, '2'],
      [NaN],
      [-0],
      [Infinity],
      Array(61).fill(1),
    ]) {
      expect(bars(value)).toBeNull();
      expect(timeline(value, { unit: 's' })).toBeNull();
      expect(spans(value)).toBeNull();
      expect(units(1, value, options)).toBeNull();
      expect(marks(value, { yes: '', no: '', each: '' })).toBeNull();
    }
    for (const at of [-1, 24, NaN, -0, '5', undefined, null]) {
      expect(dial(24, [{ at, label: '' }])).toBeNull();
    }
    for (const count of [-1, 1.5, -0, NaN, '3', undefined]) {
      expect(units(count, [1], options)).toBeNull();
      expect(pile(count, 'box', 'boxes')).toBeNull();
    }
    expect(units(61, [1], options)).toBeNull();
    expect(units(1, [0], options)).toBeNull();
    expect(spans([[1, 2, 3]])).toBeNull();
  });

  it('never throw and never give a number that breaks a scale, whatever the player typed', async () => {
    const junk = fc.anything({ withNullPrototype: false, maxDepth: 3 });
    await fc.assert(
      fc.property(
        fc.oneof(junk, fc.array(fc.double()), fc.array(fc.array(fc.double()))),
        (value) => {
          const sketches = [
            bars(value),
            timeline(value, { unit: 's' }),
            spans(value),
            dial(24, [{ at: value, label: '' }]),
            units(value, value, { unit: '', container: '' }),
            drawInput(undefined, [value], ['a']),
          ];
          JSON.stringify(sketches, (_, field: unknown) => {
            if (typeof field === 'number') expect(Math.abs(field)).toBeLessThanOrEqual(1e15);
            return field;
          });
          marks(value, { yes: '', no: '', each: '' });
          pile(value, 'box', 'boxes');
        },
      ),
      { seed: 20_260_103, numRuns: 1_000 },
    );
  });
});

it('writes strings and fields as source', () => {
  expect(show({ a: ['x"', undefined], 'b-c': null })).toBe(
    '{ a: ["x\\"", undefined], ["b-c"]: null }',
  );
});
