import { readdirSync } from 'node:fs';
import * as fc from 'fast-check';
import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadQuickJS } from '../engine/quickjs';
import { judge, MAX_INPUT_LENGTH } from '../engine/sandbox';
import { puzzles } from './index';
import { fuzzCases } from './test-support/cases';
import { compile, valueOf } from './test-support/native';
import { outsideSpec } from './test-support/outside-spec';
import type { Puzzle } from './types';

const SEED = 20_260_101;
const NATIVE_RUNS = 5_000;
const SANDBOX_RUNS = 60;

const REQUIRED = [
  'id',
  'since',
  'title',
  'agent',
  'spec',
  'message',
  'fn',
  'params',
  'exampleInput',
  'before',
  'after',
  'reference',
  'accepts',
  'verdict',
  'explanation',
];
const BUG_ONLY = ['breakingInput', 'incident', 'incidentCost'];
const OPTIONAL = ['retired'];

let quickjs: QuickJSWASMModule;
beforeAll(async () => {
  quickjs = await loadQuickJS();
});

const listOf = (args: unknown[]) => args.map((arg) => JSON.stringify(arg)).join(', ');

describe('puzzle list', () => {
  it('contains every puzzle folder exactly once', () => {
    const folders = readdirSync(new URL('.', import.meta.url), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== 'test-support')
      .map((entry) => entry.name);
    expect(puzzles.map((puzzle) => puzzle.id).sort()).toEqual(folders.sort());
  });

  it('has no id twice, so an id names one puzzle for good', () => {
    const ids = puzzles.map((puzzle) => puzzle.id);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });

  it('has no test data without a puzzle', () => {
    const ids = puzzles.map((puzzle) => puzzle.id);
    const keys = [...Object.keys(fuzzCases), ...Object.keys(outsideSpec)];
    expect(keys.filter((id) => !ids.includes(id))).toEqual([]);
  });
});

describe.each(puzzles.map((puzzle) => [puzzle.id, puzzle] as const))('%s', (id, puzzle) => {
  const fuzz = fuzzCases[id];
  const run = (input: string, overrides: Partial<Puzzle> = {}) =>
    judge(quickjs, { ...puzzle, ...overrides, input });

  it('has valid metadata', () => {
    expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(['bug', 'clean']).toContain(puzzle.verdict);

    const expected = puzzle.verdict === 'bug' ? [...REQUIRED, ...BUG_ONLY] : REQUIRED;
    const present = Object.keys(puzzle).filter((field) => !OPTIONAL.includes(field));
    expect(present.sort(), 'missing or unexpected fields').toEqual(expected.sort());

    expect(Number.isInteger(puzzle.since), 'since is not a whole number').toBe(true);
    expect(puzzle.since, 'since is before the first shift').toBeGreaterThanOrEqual(1);
    if ('retired' in puzzle) {
      expect(Number.isInteger(puzzle.retired), 'retired is not a whole number').toBe(true);
      expect(puzzle.retired, 'retired is not after since').toBeGreaterThan(puzzle.since);
    }
    for (const [field, value] of Object.entries(puzzle)) {
      if (typeof value === 'string') expect(value.trim(), `${field} is empty`).not.toBe('');
    }
    expect(puzzle.params.length).toBeGreaterThan(0);
    for (const param of puzzle.params) {
      expect(Object.keys(param).sort()).toEqual(['name', 'type']);
      expect(param.name).toMatch(/^[A-Za-z_$][\w$]*$/);
      expect(param.type.trim()).not.toBe('');
    }
    expect(puzzle.after, 'the diff is empty').not.toBe(puzzle.before);

    if (puzzle.verdict === 'bug') {
      expect(Number.isInteger(puzzle.incidentCost)).toBe(true);
      expect(puzzle.incidentCost).toBeGreaterThan(0);
      expect(puzzle.breakingInput!.length, 'too long to type').toBeLessThanOrEqual(80);
    }
  });

  it('accepts exampleInput, which does not reveal a bug', () => {
    expect(run(puzzle.exampleInput)).toMatchObject({ kind: 'same', expected: { type: 'return' } });
  });

  if (puzzle.verdict === 'bug') {
    it('is broken by breakingInput', () => {
      expect(run(puzzle.breakingInput!)).toMatchObject({
        kind: 'different',
        expected: { type: 'return' },
      });
      if (!fuzz?.newBehaviour) {
        const old = run(puzzle.breakingInput!, { after: puzzle.before });
        expect(old.kind, 'the bug was there before the change').toBe('same');
      }
    });
  }

  it('rejects malformed input with a reason', () => {
    const example = JSON.parse(`[${puzzle.exampleInput}]`) as unknown[];
    const accepts = compile(puzzle.accepts, 'accepts');
    const verdictOn = (args: string) => {
      const verdict = valueOf(accepts(`[${args}]`));
      if (verdict !== true) expect(verdict, args).toEqual(expect.stringMatching(/\S/));
      return verdict;
    };

    const outsideEverySpec = [
      '',
      listOf(example.slice(1)),
      listOf([...example, 1]),
      `${listOf(example)}, undefined`,
      ...['undefined', 'NaN', 'Infinity', '-0', '0.5', '1n', 'new Set()', 'new Map()'].flatMap(
        (junk) => replaceEachPart(example, junk),
      ),
    ];
    for (const args of outsideEverySpec) {
      expect(verdictOn(args), `accepted: ${args}`).not.toBe(true);
      const result = run(args);
      expect(result, args).toMatchObject({ kind: 'invalid' });
    }

    // Some of these may be valid for a given puzzle, but none may crash the check.
    const maybeValid = ['null', 'true', '""', '"1"', '{}', '[]', '[,]', '-1', '1e21', '[[]]'];
    for (const args of maybeValid.flatMap((junk) => replaceEachPart(example, junk))) {
      if (verdictOn(args) === true) expect(run(args).kind, args).not.toBe('invalid');
    }

    const huge = replaceEachPart(example, '"x".repeat(1e5)').concat(
      replaceEachPart(example, 'Array(1e5).fill(1)'),
    );
    for (const args of huge) expect(verdictOn(args), `accepted: ${args}`).not.toBe(true);
  });

  it('rejects input just outside its spec', () => {
    const inputs = outsideSpec[id];
    if (!inputs?.length) {
      expect.fail(
        `Puzzle "${id}" needs inputs just outside its spec. Add "${id}" to outsideSpec in src/puzzles/test-support/outside-spec.ts.`,
      );
    }
    const accepts = compile(puzzle.accepts, 'accepts');
    for (const input of inputs) {
      // Asking accepts directly makes sure the input was refused by a rule, not by a typing error.
      const reason = valueOf(accepts(`[${input}]`));
      expect(reason, `accepts allows: ${input}`).toEqual(expect.stringMatching(/\S/));
      expect(run(input), input).toEqual({ kind: 'invalid', reason });
    }
  });

  if (puzzle.verdict === 'clean' && !fuzz) {
    it('has a fuzz case', () => {
      expect.fail(
        `Clean puzzle "${id}" needs a generator of valid inputs. Add "${id}" to fuzzCases in src/puzzles/test-support/cases.ts.`,
      );
    });
  }

  if (fuzz) {
    const { args: validArgs, oracle } = fuzz;
    // The sandbox can stop an endless loop and Node cannot, so Node only runs code that passed there.
    let sandboxPassed = false;

    it('survives fuzzing in the sandbox', async () => {
      await fc.assert(
        fc.property(validArgs, (args) => {
          const input = listOf(args);
          expect(input.length).toBeLessThanOrEqual(MAX_INPUT_LENGTH);
          const result = run(input);
          if (puzzle.verdict === 'clean') expect(result.kind).toBe('same');
          expect(result).toMatchObject({ expected: { type: 'return' } });
        }),
        { seed: SEED, numRuns: SANDBOX_RUNS },
      );
      sandboxPassed = true;
    });

    it('survives fuzzing in Node', async () => {
      expect(sandboxPassed, 'skipped: fix the sandbox run first').toBe(true);
      const accepts = compile(puzzle.accepts, 'accepts');
      const reference = compile(puzzle.reference, puzzle.fn);
      const before = compile(puzzle.before, puzzle.fn);
      const after = compile(puzzle.after, puzzle.fn);
      await fc.assert(
        fc.property(validArgs, (args) => {
          const source = `[${listOf(args)}]`;
          expect(valueOf(accepts(source)), 'the generator produced invalid input').toBe(true);
          const expected = reference(source);
          const value = valueOf(expected);
          if (oracle) {
            const second = (oracle as (...args: unknown[]) => unknown)(...args);
            expect(value, 'reference disagrees with the oracle').toStrictEqual(second);
          }
          if (!fuzz.newBehaviour) {
            expect(before(source), 'before disagrees with reference').toBe(expected);
          }
          if (puzzle.verdict === 'clean') {
            expect(after(source), 'after disagrees with reference').toBe(expected);
          }
        }),
        { seed: SEED, numRuns: NATIVE_RUNS },
      );
    });
  }
});

/** The argument list as source, once for every value nested in it, with that value replaced. */
function replaceEachPart(args: unknown[], replacement: string): string[] {
  const variants = (value: unknown): string[] => {
    if (typeof value !== 'object' || value === null) return [replacement];
    const isArray = Array.isArray(value);
    const parts = Object.entries(value).map(([key, part]) => ({
      prefix: isArray ? '' : `${JSON.stringify(key)}: `,
      part: part as unknown,
    }));
    const nested = parts.flatMap(({ part }, index) =>
      variants(part).map((variant) => {
        const body = parts
          .map((p, i) => p.prefix + (i === index ? variant : JSON.stringify(p.part)))
          .join(', ');
        return isArray ? `[${body}]` : `{ ${body} }`;
      }),
    );
    return [replacement, ...nested];
  };
  // Drops the brackets of the argument list, and the variant that replaced the list as a whole.
  return variants(args)
    .slice(1)
    .map((list) => list.slice(1, -1));
}
