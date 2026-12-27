import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Judge } from '../../engine/client';
import { loadQuickJS } from '../../engine/quickjs';
import { judge as judgeNow } from '../../engine/sandbox';
import { parseLog, type LogEntry } from '../../game/log';
import { puzzles } from '../../puzzles';
import type { Puzzle } from '../../puzzles/types';
import { en } from '../languages/en';
import { exhibitsOf, storyOf } from './exhibits';
import { createLab } from './lab';

const entry = (shift: number, id: string, more: Partial<LogEntry> = {}): LogEntry => ({
  shift,
  id,
  outcome: 'caught',
  misses: 0,
  delta: 20_000,
  ...more,
});
const escaped = { outcome: 'shipped-bug', delta: -40_000 } as const;
const bugs = puzzles.filter(({ verdict }) => verdict === 'bug');
const [first, second] = bugs as [Puzzle, Puzzle];
const clean = puzzles.find(({ verdict }) => verdict === 'clean')!;

const keys = (entries: LogEntry[]) => exhibitsOf(entries, puzzles).map(({ key }) => key);
const stories = (entries: LogEntry[]) =>
  exhibitsOf(entries, puzzles).map((exhibit) => storyOf(en.museum, exhibit));

describe('what hangs in the museum', () => {
  it('hangs every bug that was caught or got away, latest first', () => {
    const entries = [entry(3, first.id), entry(4, second.id, escaped)];
    expect(keys(entries)).toEqual([`4/${second.id}`, `3/${first.id}`]);
    expect(exhibitsOf(entries, puzzles).map(({ how }) => how)).toEqual(['escaped', 'caught']);
  });

  it('leaves out the decisions that are no exhibit', () => {
    expect(
      keys([
        entry(3, first.id, { outcome: 'blocked', delta: -10_000 }),
        entry(3, clean.id, { outcome: 'shipped-clean', delta: 5_000 }),
      ]),
    ).toEqual([]);
  });

  it('hangs a puzzle once, as it went the last time', () => {
    const entries = [
      entry(3, first.id, { input: 'the old input' }),
      entry(5, second.id),
      entry(9, first.id, escaped),
      entry(12, first.id, { outcome: 'blocked', delta: -10_000 }),
    ];
    const [latest, other, ...rest] = exhibitsOf(entries, puzzles);
    expect(latest).toMatchObject({ key: `9/${first.id}`, how: 'escaped' });
    expect(latest).not.toHaveProperty('input');
    expect(other!.key).toBe(`5/${second.id}`);
    expect(rest).toEqual([]);
  });

  it('passes over puzzles that are gone, or that have no bug', () => {
    expect(
      keys([
        entry(1, 'a-puzzle-from-long-ago'),
        entry(1, '__proto__'),
        entry(1, 'constructor'),
        entry(1, clean.id, { input: clean.exampleInput }),
        entry(1, clean.id, escaped),
        entry(1, first.id),
      ]),
    ).toEqual([`1/${first.id}`]);
  });

  it('hangs what is left of a damaged log', () => {
    const saved = parseLog(
      JSON.stringify({
        version: 1,
        seed: 7,
        entries: [
          null,
          'text',
          { shift: 'one', id: first.id, outcome: 'caught', misses: 0, delta: 0 },
          { ...entry(2, second.id), outcome: '<img src=x>' },
          { ...entry(2, first.id), input: 'x'.repeat(201) },
        ],
      }),
    );
    const entries = saved.state === 'read' ? [...saved.entries] : [];
    expect(keys(entries)).toEqual([`2/${first.id}`]);
    expect(exhibitsOf(entries, puzzles)[0]).not.toHaveProperty('input');
  });

  it('tells the shift, the try and the price from the log, and never an input', () => {
    expect(
      stories([
        entry(1, first.id, { misses: 1, input: 'secret' }),
        entry(1_234_567, second.id, { ...escaped, delta: -1_042_000, misses: 1 }),
      ]),
    ).toEqual([
      'Escaped in shift 1234567. It cost $1,042,000, misses included.',
      'Caught in shift 1 on try 2.',
    ]);
    expect(stories([entry(2, first.id, escaped)])).toEqual([
      'Escaped in shift 2. It cost $40,000.',
    ]);
  });

  it('does not talk about a price that makes no sense', () => {
    for (const delta of [0, 40_000]) {
      expect(stories([entry(2, first.id, { ...escaped, delta })])).toEqual(['Escaped in shift 2.']);
    }
  });
});

describe('what an exhibit shows', () => {
  let quickjs: QuickJSWASMModule;
  beforeAll(async () => {
    quickjs = await loadQuickJS();
  });
  const sandbox: Pick<Judge, 'judge'> = {
    judge: async (request) => judgeNow(quickjs, request),
  };
  const hang = (one: LogEntry, from = puzzles) => exhibitsOf([one], from)[0]!;

  it.each(bugs.map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s still breaks, caught or escaped',
    async (id, { breakingInput }) => {
      const prove = createLab(sandbox);
      const caught = await prove(hang(entry(1, id, { input: breakingInput! })));
      expect(caught).toMatchObject({ isOwn: true, result: { kind: 'different' } });
      const away = await prove(hang(entry(2, id, escaped)));
      expect(away).toMatchObject({ isOwn: false, result: { kind: 'different' } });
    },
  );

  // The label says `Old code` for what the judge expects, which is what `reference` returns.
  it.each(bugs.map((puzzle) => [puzzle.id, puzzle] as const))(
    'the old code of %s returns what the label says',
    (_, puzzle) => {
      const old = { ...puzzle, after: puzzle.before, input: puzzle.breakingInput! };
      expect(judgeNow(quickjs, old).kind).toBe('same');
    },
  );

  it.each([
    ['was not kept', undefined],
    ['does not split the lanes any more', first.exampleInput],
    ['is refused', 'not, an, input'],
    ['is code', 'globalThis.alert(1)'],
  ])('shows the input of the puzzle when the saved one %s', async (_, input) => {
    const proof = await createLab(sandbox)(
      hang(entry(1, first.id, input === undefined ? {} : { input })),
    );
    const own = judgeNow(quickjs, { ...first, input: first.breakingInput! });
    expect(proof).toEqual({ isOwn: false, result: own });
  });

  it('shows nothing when no input splits the lanes', async () => {
    const repaired = [{ ...first, after: first.reference }];
    expect(await createLab(sandbox)(hang(entry(1, first.id, escaped), repaired))).toBeNull();
  });

  it('runs an exhibit once, and again only after the sandbox broke', async () => {
    const judge = vi.fn(sandbox.judge).mockRejectedValueOnce(new Error('broken'));
    const prove = createLab({ judge });
    const exhibit = hang(entry(1, first.id, escaped));
    await expect(prove(exhibit)).rejects.toThrow('broken');
    const [a, b] = await Promise.all([prove(exhibit), prove(exhibit)]);
    expect(a).toBe(b);
    expect(a).not.toBeNull();
    expect(judge).toHaveBeenCalledTimes(2);
  });
});
