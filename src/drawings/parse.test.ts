import { isDeepStrictEqual } from 'node:util';
import * as fc from 'fast-check';
import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { PRELUDE } from '../engine/prelude';
import { loadQuickJS } from '../engine/quickjs';
import { judge } from '../engine/sandbox';
import { parseArgs, show } from './parse';

const SEED = 20_260_102;

let quickjs: QuickJSWASMModule;
beforeAll(async () => {
  quickjs = await loadQuickJS();
});

/** What the game's own sandbox reads: the source of the argument list, or `null`. */
function judged(input: string): string | null {
  const result = judge(quickjs, {
    input,
    fn: 'f',
    after: 'function f() {}',
    reference: 'function f() {}',
    accepts: 'function accepts() { return true; }',
  });
  return result.kind === 'invalid' ? null : `[${result.input}]`;
}

/**
 * The same engine and serializer, but one context for many texts, because a new sandbox for each
 * would take minutes. Only texts that the parser takes come here, and those cannot change globals.
 */
function reader(): { read: (input: string) => string | null; close: () => void } {
  const context = quickjs.newContext();
  context.unwrapResult(context.evalCode(PRELUDE)).dispose();
  return {
    read: (input) => {
      const result = context.evalCode(`(() => __serialize([\n${input}\n]))()`);
      const text = result.error ? null : context.getString(result.value);
      result.dispose();
      return text;
    },
    close: () => context.dispose(),
  };
}

/** The value of canonical source, read by the JavaScript engine that runs this test. */
const evaluate = (source: string): unknown => new Function(`return ${source};`)();

/** Fails when the parser gives a value that differs from what the engine wrote. */
function expectSame(input: string, args: unknown[], engine: string | null) {
  const why = `${JSON.stringify(input)} is ${show(args)} here and ${engine} in the sandbox`;
  // The text also compares the order of the fields.
  if (show(args) !== engine || !isDeepStrictEqual(args, evaluate(engine))) throw new Error(why);
}

describe('parseArgs', () => {
  it.each<[string, unknown[]]>([
    ['', []],
    [' \n\t ', []],
    ['1, -2.5, .5, 5., 1e3, 1E-7', [1, -2.5, 0.5, 5, 1000, 1e-7]],
    ['-0, 0, -NaN, -Infinity', [-0, 0, NaN, -Infinity]],
    ['1e999, 1e-999, 123456789012345678901234567890', [Infinity, 0, 1.2345678901234568e29]],
    ['0.1000000000000000055511151231257827, 9007199254740993', [0.1, 9007199254740992]],
    ['true, false, null, undefined', [true, false, null, undefined]],
    [`"it's", 'say "hi"', "\\"\\'\\\\\\n\\t"`, ["it's", 'say "hi"', '"\'\\\n\t']],
    ['"\\u0041\\ud83d\\ude00\\\\u0041", "\\b\\f\\r"', ['A\u{1f600}\\u0041', '\b\f\r']],
    ['"é 日本 \u{1f600}", "2024-02-29"', ['é 日本 \u{1f600}', '2024-02-29']],
    ['"\\ud800"', ['\ud800']],
    ['"\x7f\x85\u2028\u2029\u202e\ufeff", "\\u0000"', ['\x7f\x85\u2028\u2029\u202e\ufeff', '\0']],
    ['"// no", "/* no */", "<!-- no"', ['// no', '/* no */', '<!-- no']],
    ['[], [1, 2,], [[3], []],', [[], [1, 2], [[3], []]]],
    ['{}, { a: 1, "b c": [2], true: 3, }', [{}, { a: 1, 'b c': [2], true: 3 }]],
    ['{ ["e-mail"]: 1, $_: 2 }', [{ 'e-mail': 1, $_: 2 }]],
    ['{ b: 1, a: 2, b: 3 }', [{ b: 3, a: 2 }]],
    ['{ b: 1, "2": 1, "1": 1 }', [{ 1: 1, 2: 1, b: 1 }]],
    ['{ constructor: 1, toString: null }', [{ constructor: 1, toString: null }]],
  ])('reads %j as the sandbox does', (input, args) => {
    expect(parseArgs(input)).toStrictEqual(args);
    expectSame(input, args, judged(input));
  });

  it.each([
    '010',
    '08',
    '1_0',
    '1__0',
    '0x10',
    '0b1',
    '1n',
    '--1',
    '- 1',
    '+1',
    '1.5.2',
    '1 2',
    '-',
    '.',
    '"\\x41"',
    '"\\0"',
    '"\\u{41}"',
    '"\\u41"',
    '"\\q"',
    '"\\N"',
    '"a',
    '\'a"',
    '"a\nb"',
    '"a\\\nb"',
    '"\ud800"',
    '"\x1f"',
    '"\0"',
    '`a`',
    '/a/',
    'a',
    'NAN',
    'True',
    'null1',
    '"a" "b"',
    '\xA01',
    '[1,,2]',
    '[,1]',
    '[,]',
    ',',
    '1,,',
    '[1',
    '1]',
    '[1}',
    '1], [2',
    '[1 2]',
    '-[1]',
    '-"1"',
    '{ __proto__: null }',
    '{ "__proto__": 1 }',
    '{ ["__proto__"]: 1 }',
    '{ "\\u005f_proto__": 1 }',
    '{ a }',
    '{ a: }',
    '{ a: 1 b: 2 }',
    '{ 1: 2 }',
    '{ [a]: 1 }',
    '{ ["a": 1 }',
    '{ get a() {} }',
    '{ , }',
    '{ -1: 2 }',
    '{ -NaN: 2 }',
    '{ \\u0061: 1 }',
    '{ : 1 }',
    '{ [1]: 1 }',
    '{ é: 1 }',
    '...[1]',
    '[...[1]]',
    '{ ...{ a: 1 } }',
    '1 // one',
    '1 /* one */',
    '1 <!-- one',
    '(1)',
    '1 + 1',
    'new Map([])',
    'f()',
    'x => 1',
    '1; 2',
    'Date',
    'this',
  ])('refuses %j', (input) => {
    expect(parseArgs(input)).toBeNull();
  });

  it('refuses long and deeply nested text quickly', () => {
    expect(parseArgs(`${'['.repeat(10)}${']'.repeat(10)}`)).not.toBeNull();
    expect(parseArgs(`${'['.repeat(12)}${']'.repeat(12)}`)).toBeNull();
    expect(parseArgs('['.repeat(2_000))).toBeNull();
    expect(parseArgs('1,'.repeat(1_000))).toHaveLength(1_000);
    expect(parseArgs('1,'.repeat(1_001))).toBeNull();
    expect(parseArgs(`"${'\\'.repeat(1_997)}"`)).toBeNull();
  });

  it('reads every string that the sandbox writes', async () => {
    const engine = reader();
    await fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 60 }), (text) => {
        const canonical = engine.read(JSON.stringify(text))!;
        expect(parseArgs(canonical)).toEqual([[text]]);
      }),
      { numRuns: 5_000, seed: SEED },
    );
    // Every character that needs no pair, in pieces that fit the limit on length.
    for (let start = 0; start < 0x10000; start += 256) {
      const codes = Array.from({ length: 256 }, (_, offset) => start + offset);
      const text = String.fromCharCode(...codes);
      expect(parseArgs(engine.read(JSON.stringify(text))!)).toEqual([[text]]);
    }
    engine.close();
  });

  const space = fc.constantFrom('', '', ' ', '\n', ' \t', '\r\n');
  const number = fc.oneof(
    fc.integer().map(String),
    fc.double().map(show),
    fc.constantFrom('-0', '0.0', '1.', '.5', '5e-324', '1e400', '1E+2', '-.0', '0e0', '010', '1_0'),
    fc.stringMatching(/^-?\d{1,25}(\.\d{0,25})?(e-?\d{1,3})?$/),
  );
  const string = fc.oneof(
    fc.string({ unit: 'binary', maxLength: 8 }).map((text) => JSON.stringify(text)),
    fc
      .array(
        fc.constantFrom(
          'a',
          '1',
          ' ',
          ',',
          ']',
          '/*',
          '//',
          '${',
          '\\n',
          '\\t',
          '\\\\',
          "\\'",
          '\\"',
          "'",
          '\\u0041',
          '\\ud800',
          '\\udc00',
          '\\x41',
          '\\0',
          '\ud800',
          '\udc00',
          '\u{1f600}',
          'é',
          '\u2028',
          '\u202e',
          '\ufeff',
          '\u00a0',
          '\u0085',
          '\x7f',
        ),
        { maxLength: 6 },
      )
      .chain((parts) => fc.constantFrom('"', "'").map((quote) => quote + parts.join('') + quote)),
  );
  const word = fc.constantFrom(
    'true',
    'false',
    'null',
    'undefined',
    'NaN',
    'Infinity',
    '-Infinity',
  );
  const key = fc.oneof(
    fc.constantFrom('a', 'b', '"a"', "'b'", '["a"]', '"1"', '"0"', '["-1"]', '$', 'if', 'get'),
    fc.constantFrom('__proto__', '"__proto__"', '["__proto__"]', 'constructor', 'toString', '1'),
    string,
    string.map((text) => `[${text}]`),
  );
  /** Joins items with odd spacing, sometimes with a trailing comma, and rarely with a hole. */
  const joined = (item: fc.Arbitrary<string>) =>
    fc
      .tuple(fc.array(fc.tuple(space, item, space), { maxLength: 4 }), fc.nat(40))
      .map(([parts, end]) => {
        const text = parts.map((part) => part.join('')).join(',');
        return end < 8 && parts.length > 0 ? `${text},` : end === 40 ? `${text},,` : text;
      });
  const { value } = fc.letrec<{ value: string }>((tie) => ({
    value: fc.oneof(
      { depthSize: 'small', withCrossShrink: true },
      fc.oneof(number, string, word),
      joined(tie('value')).map((text) => `[${text}]`),
      joined(fc.tuple(key, space, tie('value')).map(([k, gap, v]) => `${k}${gap}:${gap}${v}`)).map(
        (text) => `{${text}}`,
      ),
    ),
  }));
  const args = joined(value);

  const noise = fc.constantFrom(
    '',
    '-',
    '0',
    '1',
    '_',
    '.',
    'e',
    'n',
    'x',
    ',',
    ':',
    '[',
    ']',
    '{',
    '}',
    '"',
    "'",
    '\\',
    '`',
    '...',
    '//',
    '/*',
    '*/',
    '\n',
    '+',
    '(',
    ')',
    'u',
    'null',
    '\u2028',
    '\u00a0',
    '\ufeff',
    '\ud800',
    '<!--',
    '-->',
    'a',
    '__proto__',
    '=',
    ';',
    '\0',
  );
  /** Valid text with a few characters replaced, so it is nearly right. */
  const damaged = fc
    .tuple(args, fc.array(fc.tuple(fc.nat(), fc.nat(2), noise), { minLength: 1, maxLength: 3 }))
    .map(([text, edits]) =>
      edits.reduce((result, [position, removed, added]) => {
        const at = position % (result.length + 1);
        return result.slice(0, at) + added + result.slice(at + removed);
      }, text),
    );
  const soup = fc.array(noise, { maxLength: 8 }).map((parts) => parts.join(''));

  it.each([
    { name: 'well-formed text', texts: args, runs: 14_000, atLeast: 5_000 },
    { name: 'damaged text', texts: damaged, runs: 40_000, atLeast: 1_000 },
    { name: 'loose characters', texts: soup, runs: 6_000, atLeast: 200 },
  ])('never disagrees with the engine on $name', async ({ texts, runs, atLeast }) => {
    const engine = reader();
    let taken = 0;
    await fc.assert(
      fc.property(texts, (input) => {
        const parsed = parseArgs(input);
        if (!parsed) return;
        taken++;
        expectSame(input, parsed, engine.read(input));
      }),
      { numRuns: runs, seed: SEED },
    );
    engine.close();
    // Otherwise a parser that refuses everything would pass.
    expect(taken).toBeGreaterThan(atLeast);
  });

  it('agrees with whole judgements, and reads the text that they return', async () => {
    await fc.assert(
      fc.property(args, (input) => {
        const parsed = parseArgs(input);
        if (!parsed) return;
        const canonical = judged(input);
        expectSame(input, parsed, canonical);
        expectSame(canonical!, parseArgs(canonical!) ?? [], `[${canonical}]`);
      }),
      { numRuns: 300, seed: SEED },
    );
  });
});
