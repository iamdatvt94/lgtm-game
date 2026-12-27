/**
 * The drawings that puzzles bring: `src/puzzles/<id>/drawing.ts`. They are tested here because the
 * lanes are what uses them, and a test in `src/puzzles` may not import `src/drawings`.
 */
import * as fc from 'fast-check';
import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { drawInput, drawOutput, parseArgs, show, type Drawing } from '../../drawings';
import { loadQuickJS } from '../../engine/quickjs';
import { judge } from '../../engine/sandbox';
import { puzzles } from '../../puzzles';
import { fuzzCases } from '../../puzzles/test-support/cases';
import { outsideSpec } from '../../puzzles/test-support/outside-spec';
import { lookUp } from '../languages/lookUp';
import { drawingOf } from './drawingOf';
import { lanesOf, type LanesResult } from './model';

const SEED = 20_260_101;
const files = Object.keys(import.meta.glob('../../puzzles/*/drawing.ts'));
const DRAWN = files.map((file) => file.split('/').at(-2)!);

let quickjs: QuickJSWASMModule;
beforeAll(async () => {
  quickjs = await loadQuickJS();
});

const puzzleOf = (id: string) => puzzles.find((one) => one.id === id)!;
const namesOf = (id: string) => puzzleOf(id).params.map(({ name }) => name);
const source = (args: readonly unknown[]) => args.map(show).join(', ');

/** What the player sees for this text in the field. */
const input = (id: string, text: string) => drawInput(drawingOf(id), parseArgs(text)!, namesOf(id));
const automatic = (id: string, text: string) => drawInput(undefined, parseArgs(text)!, namesOf(id));
const output = (id: string, value: string) => drawOutput(drawingOf(id), { type: 'return', value });

function run(id: string, text: string): LanesResult {
  const result = judge(quickjs, { ...puzzleOf(id), input: text });
  if (result.kind === 'invalid') throw new Error(result.reason);
  return result;
}

/** Calls the drawing itself, without the safety net of `drawInput`. */
const direct = (drawing: Drawing, args: unknown[]) => {
  drawing.input!(...args);
  drawing.output!(args[0]);
};

const junk = fc.oneof(
  fc.anything(),
  fc.constantFrom(-0, NaN, Infinity, -1, 1e308, 2 ** 53, '', '<b>&', '\u202e', null, undefined),
  fc.array(fc.oneof(fc.double(), fc.boolean(), fc.string())),
);

/** Results of every kind that the drawings know. */
const OUTPUTS = [-1, 0, 1, 3, 40, true, false, [true, false]];

describe('every drawing of a puzzle', () => {
  it('belongs to a puzzle in the list', () => {
    expect(DRAWN).toEqual(expect.arrayContaining(['fewest-boxes', 'quiet-hours', 'rate-limit']));
    expect(puzzles.map(({ id }) => id)).toEqual(expect.arrayContaining(DRAWN));
  });

  // Otherwise a player could learn that a puzzle with its own drawing always has a bug, or never.
  it('says nothing about the verdict by being there', () => {
    const verdicts = new Set(DRAWN.map((id) => puzzleOf(id).verdict));
    expect([...verdicts].sort()).toEqual(['bug', 'clean']);
  });

  // Otherwise a translation of the puzzle would leave it in English without a word about it.
  it.each(DRAWN)('%s lists every word that it can show', async (id) => {
    const drawing = drawingOf(id)!;
    const table = Object.fromEntries((drawing.words ?? []).map((word) => [word, word]));
    const code = new RegExp(`^(true|false|${namesOf(id).join('|')})\\b`);
    const calls = await fc.sample(fuzzCases[id]!.args, { seed: SEED, numRuns: 300 });
    const shown = calls
      .flatMap((args) => [
        drawing.input!(...args),
        ...OUTPUTS.map((value) => drawing.output!(value)),
      ])
      .flatMap((picture) => Object.entries(picture ?? {}))
      .flatMap(([key, value]) =>
        typeof value === 'string' && key !== 'kind' && key !== 'icon' ? [value] : [],
      );
    expect(shown.length).toBeGreaterThan(0);
    const unlisted = shown.filter(
      (text) => /[a-z]{2}/i.test(text) && !code.test(text) && lookUp(table, text) === undefined,
    );
    expect([...new Set(unlisted)]).toEqual([]);
  });

  it('is drawn in the words of a translation, and keeps the values', () => {
    const words = { allowed: 'erlaubt', refused: 'abgelehnt', request: 'Anfrage' };
    const translated = drawingOf('rate-limit', words)!;
    expect(drawingOf('rate-limit', words)).toBe(translated);
    expect(translated.output!([true])).toEqual({
      ...drawingOf('rate-limit')!.output!([true]),
      yes: 'erlaubt',
      no: 'abgelehnt',
      each: 'Anfrage',
    });
    expect(translated.input!([1, 2], 3)).toEqual(drawingOf('rate-limit')!.input!([1, 2], 3));
    const boxes = drawingOf('fewest-boxes', { '# boxes': '# Kisten' })!;
    expect(JSON.stringify(boxes.output!(3))).toContain('3 Kisten');
  });

  it.each(DRAWN)('%s never throws', async (id) => {
    const drawing = drawingOf(id)!;
    await fc.assert(
      fc.property(fc.array(junk, { maxLength: 5 }), (args) => direct(drawing, args)),
      { seed: SEED, numRuns: 2_000 },
    );
  });

  it.each(DRAWN)(
    '%s draws text that the sandbox refuses, or leaves it to the automatic one',
    (id) => {
      for (const text of outsideSpec[id]!) {
        const args = parseArgs(text);
        if (args?.length) expect(drawInput(drawingOf(id), args, namesOf(id)), text).not.toBeNull();
      }
    },
  );

  it.each(DRAWN)('%s shows an argument too many', (id) => {
    const text = `${puzzleOf(id).exampleInput}, "more"`;
    expect(input(id, text)).toEqual(automatic(id, text));
    expect(JSON.stringify(input(id, text))).toContain('more');
  });

  it.each(DRAWN)('%s draws the same lanes as the sandbox judged', async (id) => {
    await fc.assert(
      fc.property(fuzzCases[id]!.args, (args) => {
        const result = run(id, source(args));
        const drawing = drawingOf(id);
        const lanes = lanesOf(result, drawing);
        expect(lanes.at === null).toBe(result.kind === 'same');
        // The lanes part where the results do.
        if (result.kind === 'different' && lanes.kind === 'marks') {
          const [old, now] = [result.expected, result.actual].map(
            (outcome) => parseArgs((outcome as { value: string }).value)![0] as boolean[],
          );
          expect(lanes.at).toBe(old!.findIndex((value, index) => value !== now![index]));
          expect(lanes.each).toBe('request');
        }
        // The two versions of a print are what the sandbox said, never the other one.
        if (result.expected.type === 'return')
          expect(lanes.old).toEqual(
            lanesOf({ ...result, kind: 'same', expected: result.expected }, drawing).old,
          );
      }),
      { seed: SEED, numRuns: 150 },
    );
  });

  it.each(DRAWN)('%s shows an error and a call that never ends', (id) => {
    const expected = run(id, puzzleOf(id).exampleInput).expected;
    for (const [actual, text] of [
      [{ type: 'throw', message: 'TypeError: <b>no</b>' }, 'Throws TypeError: <b>no</b>'],
      [{ type: 'timeout' }, 'Never finishes'],
    ] as const) {
      const lanes = lanesOf(
        { kind: 'different', input: puzzleOf(id).exampleInput, expected, actual },
        drawingOf(id),
      );
      expect(lanes).toMatchObject({ kind: 'text', at: 0, new: { text, icon: 'problem' } });
    }
  });
});

describe('rate-limit', () => {
  it('draws the example', () => {
    expect(input('rate-limit', '[0, 10, 20, 90], 2')).toEqual({
      kind: 'timeline',
      at: [0, 10, 20, 90],
      unit: 's',
      ruler: 60,
      aside: 'limit 2',
    });
    expect(output('rate-limit', '[true, false]')).toEqual({
      kind: 'marks',
      items: [
        { on: true, text: 'true' },
        { on: false, text: 'false' },
      ],
      yes: 'allowed',
      no: 'refused',
      each: 'request',
    });
  });

  it('has a moment for each request and a mark for each result', async () => {
    await fc.assert(
      fc.property(fuzzCases['rate-limit']!.args, (args) => {
        const [times, limit] = args as [number[], number];
        const text = source(args);
        // An empty list has no line. The automatic drawing says "empty list" then.
        if (!times.length) {
          expect(input('rate-limit', text)).toEqual({
            kind: 'cells',
            rows: [
              { name: 'times', items: ['[]'] },
              { name: 'limit', items: [String(limit)] },
            ],
          });
          return;
        }
        expect(input('rate-limit', text)).toEqual({
          kind: 'timeline',
          at: times,
          unit: 's',
          ruler: 60,
          aside: `limit ${limit}`,
        });
        const { expected } = run('rate-limit', text);
        const value = (expected as { value: string }).value;
        expect(output('rate-limit', value)).toMatchObject({
          kind: 'marks',
          items: (parseArgs(value)![0] as boolean[]).map((on) => ({ on, text: String(on) })),
        });
      }),
      { seed: SEED, numRuns: 150 },
    );
  });

  it('draws the times before the limit is typed, and shows no limit then', () => {
    expect(input('rate-limit', '[0, 10]')).toEqual({
      kind: 'timeline',
      at: [0, 10],
      unit: 's',
      ruler: 60,
    });
  });

  it('shows a limit of the wrong type as it was typed', () => {
    expect(input('rate-limit', '[0, 10], "2"')).toMatchObject({ aside: 'limit "2"' });
  });

  it.each(['0, 2', '["0"], 2', '[NaN], 2', '[[0]], 2', '[true], 2'])('leaves %s to cells', (text) =>
    expect(input('rate-limit', text)).toEqual(automatic('rate-limit', text)),
  );

  it.each(['[]', '[1, 0]', '[true, 1]', 'true', 'undefined'])('prints %s as it is', (value) =>
    expect(output('rate-limit', value)).toEqual(drawOutput(undefined, { type: 'return', value })),
  );
});

describe('fewest-boxes', () => {
  it('draws the items beside one box of each size', async () => {
    await fc.assert(
      fc.property(fuzzCases['fewest-boxes']!.args, (args) => {
        const [items, sizes] = args as [number, number[]];
        expect(input('fewest-boxes', source(args))).toEqual({
          kind: 'units',
          count: items,
          sizes,
          unit: items === 1 ? 'item' : 'items',
          container: 'box sizes',
        });
      }),
      { seed: SEED, numRuns: 500 },
    );
  });

  it.each([
    ['1', { text: '1 box', pile: 1 }],
    ['2', { text: '2 boxes', pile: 2 }],
    ['60', { text: '60 boxes', pile: 60 }],
    ['-1', { text: 'No exact fit (-1)' }],
  ])('prints %s with its meaning', (value, print) =>
    expect(output('fewest-boxes', value)).toEqual({ kind: 'token', ...print }),
  );

  it.each(['-2', '1.5', 'Infinity', 'NaN', '-0', '"2"', 'null', '[2]'])(
    'prints %s as it is',
    (value) =>
      expect(output('fewest-boxes', value)).toEqual(
        drawOutput(undefined, { type: 'return', value }),
      ),
  );

  it.each(['10', '10, []', '61, [2]', '10, [0]', '[2], 10', '10, [2, "5"]', '1.5, [2]'])(
    'leaves %s to the automatic drawing',
    (text) => expect(input('fewest-boxes', text)).toEqual(automatic('fewest-boxes', text)),
  );
});

describe('quiet-hours', () => {
  it('draws every accepted input as the three hours, and nothing else', () => {
    for (let hour = 0; hour < 24; hour++) {
      for (let start = 0; start < 24; start++) {
        for (let end = 0; end < 24; end++) {
          expect(input('quiet-hours', source([hour, start, end]))).toEqual({
            kind: 'dial',
            of: 24,
            marks: [
              { at: hour, label: 'hour', hand: true },
              { at: start, label: 'start' },
              { at: end, label: 'end' },
            ],
          });
        }
      }
    }
  });

  it('prints a silent bell for quiet and a bell for not quiet', () => {
    expect(output('quiet-hours', 'true')).toEqual({
      kind: 'token',
      text: 'true',
      icon: 'bell-off',
    });
    expect(output('quiet-hours', 'false')).toEqual({ kind: 'token', text: 'false', icon: 'bell' });
  });

  it.each(['1', '0', '"true"', 'null', 'undefined', '[true]'])(
    'prints %s without a bell',
    (value) =>
      expect(output('quiet-hours', value)).toEqual(
        drawOutput(undefined, { type: 'return', value }),
      ),
  );

  it.each(['14', '14, 9', '24, 9, 17', '14, -1, 17', '14, 9, "17"', '14, 9, NaN'])(
    'leaves %s to the automatic drawing',
    (text) => expect(input('quiet-hours', text)).toEqual(automatic('quiet-hours', text)),
  );
});
