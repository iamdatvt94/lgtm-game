import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../puzzles/types';
import { bug, clean } from './fixtures';
import {
  entriesOf,
  LOG_VERSION,
  MAX_INPUT_LENGTH,
  mergeEntries,
  parseLog,
  readEntry,
  serializeLog,
  withoutOldestInputs,
  type LogEntry,
} from './log';
import { balance, INTRO, reduce, type Action, type Shift } from './shift';

const bare: LogEntry = { shift: 3, id: 'alpha', outcome: 'caught', misses: 1, delta: 18_000 };
const caught: LogEntry = { ...bare, input: '1, "two"' };
const shipped: LogEntry = {
  shift: 3,
  id: 'beta',
  outcome: 'shipped-clean',
  misses: 0,
  delta: 5_000,
};

const key = (entry: LogEntry) => `${entry.shift}/${entry.id}`;
const keys = (entries: readonly LogEntry[]) => entries.map(key);

const play = (number: number | null, queue: Puzzle[], ...actions: Action[]) =>
  actions.reduce(reduce, reduce(INTRO, { type: 'start', number, queue })) as Shift;
const proof = (input: string) => ({ input, expected: '0', actual: '1' });

describe('readEntry', () => {
  it('keeps an entry that is right, field by field', () => {
    expect(readEntry(caught)).toEqual(caught);
    expect(readEntry(shipped)).toEqual(shipped);
  });

  it('keeps a puzzle that this build does not know', () => {
    expect(readEntry({ ...shipped, id: 'retired-long-ago' })).toEqual({
      ...shipped,
      id: 'retired-long-ago',
    });
  });

  it('keeps amounts and misses that today’s rules would not give', () => {
    const old = { ...shipped, misses: 7, delta: -123_456 };
    expect(readEntry(old)).toEqual(old);
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['text', 'caught'],
    ['a list', [3, 'beta', 'caught', 0, 5_000]],
    ['no shift', { ...shipped, shift: undefined }],
    ['shift zero', { ...shipped, shift: 0 }],
    ['a negative shift', { ...shipped, shift: -2 }],
    ['a shift that is not whole', { ...shipped, shift: 1.5 }],
    ['a shift as text', { ...shipped, shift: '3' }],
    ['a shift too large to count with', { ...shipped, shift: 2 ** 53 }],
    ['an id that is not text', { ...shipped, id: 7 }],
    ['an empty id', { ...shipped, id: '' }],
    ['an id that is too long', { ...shipped, id: 'x'.repeat(101) }],
    ['an unknown outcome', { ...shipped, outcome: 'shrugged' }],
    ['an outcome from the prototype', { ...shipped, outcome: 'toString' }],
    ['negative misses', { ...shipped, misses: -1 }],
    ['fractional misses', { ...shipped, misses: 0.5 }],
    ['absurdly many misses', { ...shipped, misses: 100 }],
    ['misses as text', { ...shipped, misses: '0' }],
    ['no delta', { ...shipped, delta: undefined }],
    ['a fractional delta', { ...shipped, delta: 0.5 }],
    ['a delta as text', { ...shipped, delta: '5000' }],
    ['a delta beyond any shift', { ...shipped, delta: 1_000_000_001 }],
  ])('refuses %s', (_name, value) => {
    expect(readEntry(value)).toBeNull();
  });

  it('refuses numbers that JSON cannot hold anyway', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(readEntry({ ...shipped, delta: bad })).toBeNull();
      expect(readEntry({ ...shipped, shift: bad })).toBeNull();
      expect(readEntry({ ...shipped, misses: bad })).toBeNull();
    }
  });

  it('copies only the fields it knows', () => {
    expect(readEntry({ ...shipped, html: '<img src=x onerror=alert(1)>', at: 12 })).toEqual(
      shipped,
    );
  });

  describe('input', () => {
    it.each<[string, string]>([
      ['the longest input', 'x'.repeat(MAX_INPUT_LENGTH)],
      ['an empty input', ''],
      ['text that looks like markup', '"<script>alert(1)</script>"'],
      ['letters outside ASCII', '"Đạt", "🚀", "\u00a0"'],
      ['an escaped line break, which is two plain characters', '"a\\nb"'],
    ])('keeps %s unchanged', (_name, input) => {
      expect(readEntry({ ...bare, input })).toEqual({ ...bare, input });
    });

    it.each<[string, unknown]>([
      ['an input one character too long', 'x'.repeat(MAX_INPUT_LENGTH + 1)],
      ['a clipped input', `${'x'.repeat(1_000)}… (5 more characters)`],
      ['a line break', '1,\n2'],
      ['a tab', '1,\t2'],
      ['a NUL character', '"\u0000"'],
      ['an escape character', '"\u001b[31m"'],
      ['a DEL character', '"\u007f"'],
      ['a C1 control character', '"\u0085"'],
      ['a line separator', '"\u2028"'],
      ['a paragraph separator', '"\u2029"'],
      ['a number', 7],
      ['a list', ['1']],
      ['null', null],
    ])('drops %s and keeps the entry', (_name, input) => {
      expect(readEntry({ ...bare, input })).toEqual(bare);
    });

    it.each(['shipped-clean', 'shipped-bug', 'blocked'] as const)(
      'drops it from an entry that is %s',
      (outcome) => {
        expect(readEntry({ ...bare, outcome, input: '1' })).toEqual({ ...bare, outcome });
      },
    );

    it('keeps any text unchanged or drops it, and never alters it', async () => {
      const text = fc.oneof(
        fc.string({ maxLength: 250 }),
        fc.string({ unit: 'binary', maxLength: 250 }),
        fc.string({ unit: 'grapheme', maxLength: 60 }),
      );
      const isControl = (code: number) =>
        code <= 0x1f || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029;
      await fc.assert(
        fc.property(text, (input) => {
          const entry = readEntry({ ...bare, input });
          const codes = Array.from({ length: input.length }, (_, index) => input.charCodeAt(index));
          const allowed = input.length <= MAX_INPUT_LENGTH && !codes.some(isControl);
          expect(entry).toEqual(allowed ? { ...bare, input } : bare);
        }),
        { numRuns: 500 },
      );
    });
  });

  it('never throws, and reads its own result the same way', async () => {
    await fc.assert(
      fc.property(fc.anything(), (value) => {
        const entry = readEntry(value);
        if (entry !== null) expect(readEntry(entry)).toEqual(entry);
      }),
    );
  });
});

describe('parseLog', () => {
  const log = { seed: 4_000_000_000, entries: [caught, shipped] };
  const saved = (data: unknown) => parseLog(JSON.stringify(data));
  const nothing = { state: 'read', seed: null, entries: [] };

  it('finds nothing when nothing is saved', () => {
    expect(parseLog(null)).toEqual({ state: 'none' });
  });

  it('reads what serializeLog wrote', () => {
    expect(parseLog(serializeLog(log))).toEqual({ state: 'read', ...log });
    expect(JSON.parse(serializeLog(log))).toEqual({ version: LOG_VERSION, ...log });
  });

  it.each<[string, unknown]>([
    ['the next version', { version: LOG_VERSION + 1, seed: 1, entries: [] }],
    ['a far later version in another shape', { version: 40, company: { name: 'Acme' } }],
  ])('leaves %s alone', (_name, data) => {
    expect(saved(data)).toEqual({ state: 'newer' });
  });

  it.each<[string, string]>([
    ['text that is not JSON', '{oops'],
    ['empty text', ''],
    ['null', 'null'],
    ['a number', '7'],
    ['a list', '[]'],
    ['no version', JSON.stringify({ seed: 1, entries: [] })],
    ['version zero', JSON.stringify({ version: 0, seed: 1, entries: [] })],
    ['a version that is not whole', JSON.stringify({ version: 1.5, seed: 1, entries: [] })],
    ['a version as text', JSON.stringify({ version: '1', seed: 1, entries: [] })],
    ['entries that are not a list', JSON.stringify({ version: 1, seed: 1, entries: {} })],
    ['the daily save', JSON.stringify({ version: 1, status: 'finished', number: 3, queue: ['a'] })],
  ])('reads nothing from %s', (_name, text) => {
    expect(parseLog(text)).toEqual(nothing);
  });

  it.each<[string, unknown]>([
    ['is missing', undefined],
    ['is negative', -1],
    ['is not whole', 0.5],
    ['has more than 32 bits', 2 ** 32],
    ['is text', '12'],
  ])('keeps the entries when the seed %s', (_name, seed) => {
    expect(saved({ version: 1, seed, entries: [shipped] })).toEqual({
      state: 'read',
      seed: null,
      entries: [shipped],
    });
  });

  it('accepts both ends of the seed range', () => {
    expect(saved({ version: 1, seed: 0, entries: [] })).toEqual({
      state: 'read',
      seed: 0,
      entries: [],
    });
    expect(saved({ version: 1, seed: 2 ** 32 - 1, entries: [] })).toMatchObject({
      seed: 2 ** 32 - 1,
    });
  });

  it('keeps every entry that is right when another is wrong', () => {
    const entries = [caught, { ...shipped, outcome: 'won' }, null, shipped, 'x'];
    expect(saved({ version: 1, seed: 9, entries })).toEqual({
      state: 'read',
      seed: 9,
      entries: [caught, shipped],
    });
  });

  it('keeps the first of two entries for one decision, and orders by shift', () => {
    const later = { ...shipped, shift: 4 };
    const again = { ...shipped, outcome: 'blocked', delta: -10_000 };
    expect(saved({ version: 1, seed: 9, entries: [later, shipped, again, caught] })).toEqual({
      state: 'read',
      seed: 9,
      entries: [shipped, caught, later],
    });
  });

  it('never throws', async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json()), (text) => {
        expect(['read', 'newer']).toContain(parseLog(text).state);
      }),
    );
  });
});

describe('entriesOf', () => {
  const queue = [bug('a'), clean('b'), bug('c', 60_000), clean('d'), clean('e')];
  const shift = play(
    7,
    queue,
    { type: 'miss', puzzleId: 'a', input: '1' },
    { type: 'break', puzzleId: 'a', proof: proof('0, "x"') },
    { type: 'next', puzzleId: 'a' },
    { type: 'approve', puzzleId: 'b' },
    { type: 'next', puzzleId: 'b' },
    { type: 'approve', puzzleId: 'c' },
    { type: 'next', puzzleId: 'c' },
    { type: 'miss', puzzleId: 'd', input: '1' },
    { type: 'miss', puzzleId: 'd', input: '2' },
    { type: 'block', puzzleId: 'd' },
  );

  it('lists every decision in queue order, with what it did to the balance', () => {
    expect(entriesOf(shift)).toEqual([
      { shift: 7, id: 'a', outcome: 'caught', misses: 1, delta: 18_000, input: '0, "x"' },
      { shift: 7, id: 'b', outcome: 'shipped-clean', misses: 0, delta: 5_000 },
      { shift: 7, id: 'c', outcome: 'shipped-bug', misses: 0, delta: -60_000 },
      { shift: 7, id: 'd', outcome: 'blocked', misses: 2, delta: -14_000 },
    ]);
  });

  it('accounts for the whole balance once every request on the desk is decided', () => {
    const total = entriesOf(shift).reduce((sum, entry) => sum + entry.delta, 0);
    expect(250_000 + total).toBe(balance(shift));
  });

  it('gives nothing for practice', () => {
    const practice = play(null, queue, { type: 'approve', puzzleId: 'a' });
    expect(practice.results).toHaveLength(1);
    expect(entriesOf(practice)).toEqual([]);
  });

  it.each([0, -3])('gives nothing for shift %d, before the first day', (number) => {
    expect(entriesOf(play(number, queue, { type: 'approve', puzzleId: 'a' }))).toEqual([]);
  });

  it('gives nothing before the first decision', () => {
    expect(entriesOf(play(7, queue, { type: 'miss', puzzleId: 'a', input: '1' }))).toEqual([]);
  });

  it.each<[string, string]>([
    ['is too long', 'x'.repeat(MAX_INPUT_LENGTH + 1)],
    ['was clipped for display', `${'x'.repeat(1_000)}… (12 more characters)`],
    ['has a control character', '"a\u0007"'],
  ])('leaves out an input that %s, and keeps the decision', (_name, input) => {
    const caughtIt = play(7, queue, { type: 'break', puzzleId: 'a', proof: proof(input) });
    expect(entriesOf(caughtIt)).toEqual([
      { shift: 7, id: 'a', outcome: 'caught', misses: 0, delta: 20_000 },
    ]);
  });

  it('returns only what readEntry accepts', () => {
    const odd = play(7, [bug('a', 0.5), clean('b')], { type: 'approve', puzzleId: 'a' });
    expect(entriesOf(odd)).toEqual([]);
    for (const entry of entriesOf(shift)) expect(readEntry(entry)).toEqual(entry);
  });
});

describe('mergeEntries', () => {
  const entry = fc.record({
    shift: fc.integer({ min: 1, max: 4 }),
    id: fc.constantFrom('a', 'b', 'c', 'd', 'e', 'f'),
    outcome: fc.constantFrom('caught', 'shipped-clean', 'shipped-bug', 'blocked'),
    misses: fc.integer({ min: 0, max: 3 }),
    delta: fc.integer({ min: -90_000, max: 20_000 }),
    input: fc.option(fc.string({ maxLength: 5 }), { nil: undefined }),
  });
  const entries = fc
    .array(entry, { maxLength: 30 })
    .map((list) => list.flatMap((value) => readEntry(value) ?? []));
  const firstOf = (list: readonly LogEntry[], wanted: string) =>
    list.find((candidate) => key(candidate) === wanted);

  it('keeps each decision of both sides once, whichever side comes first', async () => {
    await fc.assert(
      fc.property(entries, entries, (saved, decided) => {
        const merged = keys(mergeEntries(saved, decided));
        expect(new Set(merged).size).toBe(merged.length);
        expect(new Set(merged)).toEqual(new Set([...keys(saved), ...keys(decided)]));
        expect(new Set(keys(mergeEntries(decided, saved)))).toEqual(new Set(merged));
      }),
    );
  });

  it('lets the first decision win whole', async () => {
    await fc.assert(
      fc.property(entries, entries, (saved, decided) => {
        for (const merged of mergeEntries(saved, decided)) {
          expect(merged).toBe(firstOf(saved, key(merged)) ?? firstOf(decided, key(merged)));
        }
      }),
    );
  });

  it('never adds or replaces an input on a saved entry', () => {
    expect(mergeEntries([bare], [caught])).toEqual([bare]);
    expect(mergeEntries([caught], [{ ...caught, input: '1, 1, 1' }])).toEqual([caught]);
    expect(mergeEntries([caught], [bare])).toEqual([caught]);
  });

  it('changes nothing when the same decisions arrive again', async () => {
    await fc.assert(
      fc.property(entries, entries, (saved, decided) => {
        const merged = mergeEntries(saved, decided);
        expect(mergeEntries(merged, decided)).toEqual(merged);
        expect(mergeEntries(merged, [])).toEqual(merged);
        expect(mergeEntries(merged, merged)).toEqual(merged);
      }),
    );
  });

  it('orders by shift, and keeps the order that each side had within a shift', async () => {
    const inOrderOf = (list: readonly LogEntry[], merged: readonly LogEntry[]) => {
      const wanted = new Set(keys(merged));
      const once = [...new Set(keys(list))].filter((candidate) => wanted.has(candidate));
      const sameShift = (shift: number) => once.filter((k) => k.startsWith(`${shift}/`));
      const shifts = [...new Set(merged.map((candidate) => candidate.shift))];
      return shifts.flatMap(sameShift);
    };
    await fc.assert(
      fc.property(entries, entries, (saved, decided) => {
        const merged = mergeEntries(saved, decided);
        const shifts = merged.map((candidate) => candidate.shift);
        expect(shifts).toEqual([...shifts].sort((a, b) => a - b));

        const fromDecided = new Set(keys(decided));
        const decidedPart = merged.filter((candidate) => fromDecided.has(key(candidate)));
        const savedOnly = merged.filter((candidate) => !fromDecided.has(key(candidate)));
        expect(keys(decidedPart)).toEqual(inOrderOf(decided, decidedPart));
        expect(keys(savedOnly)).toEqual(inOrderOf(saved, savedOnly));
      }),
    );
  });

  it('gives queue order when tabs are at different places in one queue', async () => {
    // Every tab holds the start of the day's queue. A saved log may have lost entries to damage.
    const day = fc
      .tuple(
        fc.shuffledSubarray(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { minLength: 1 }),
        fc.nat(),
        fc.nat(),
        fc.array(fc.boolean(), { minLength: 8, maxLength: 8 }),
      )
      .map(([queue, one, other, kept]) => {
        const start = (length: number, outcome: LogEntry['outcome']) =>
          queue
            .slice(0, length % (queue.length + 1))
            .map((id): LogEntry => ({ shift: 2, id, outcome, misses: 0, delta: 0 }));
        return {
          queue,
          saved: start(one, 'blocked').filter((_, index) => kept[index]),
          decided: start(other, 'shipped-clean'),
        };
      });
    await fc.assert(
      fc.property(day, ({ queue, saved, decided }) => {
        const merged = mergeEntries(saved, decided);
        const position = merged.map((candidate) => queue.indexOf(candidate.id));
        expect(position).toEqual([...position].sort((a, b) => a - b));
        for (const candidate of saved) expect(merged).toContain(candidate);
      }),
    );
  });

  it('puts a later tab’s decisions after an earlier tab’s, and other days around them', () => {
    const at = (shift: number, id: string): LogEntry => ({ ...shipped, shift, id });
    const saved = [at(1, 'x'), at(2, 'a'), at(2, 'b'), at(2, 'c'), at(3, 'y')];
    const merged = mergeEntries(saved, [at(2, 'a'), at(2, 'b')]);
    expect(keys(merged)).toEqual(['1/x', '2/a', '2/b', '2/c', '3/y']);
    expect(keys(mergeEntries(saved, [at(2, 'a'), at(2, 'b'), at(2, 'c'), at(2, 'd')]))).toEqual([
      '1/x',
      '2/a',
      '2/b',
      '2/c',
      '2/d',
      '3/y',
    ]);
  });
});

describe('withoutOldestInputs', () => {
  const at = (shift: number, input?: string): LogEntry =>
    input === undefined ? { ...shipped, shift } : { ...caught, shift, input };
  const log = [at(1, 'one'), at(2), at(3, 'three'), at(4, 'four')];

  it.each<[number, (string | undefined)[]]>([
    [0, ['one', undefined, 'three', 'four']],
    [1, [undefined, undefined, 'three', 'four']],
    [2, [undefined, undefined, undefined, 'four']],
    [3, [undefined, undefined, undefined, undefined]],
    [9, [undefined, undefined, undefined, undefined]],
  ])('drops the %d oldest inputs and no decision', (count, inputs) => {
    const lighter = withoutOldestInputs(log, count);
    expect(lighter.map((candidate) => candidate.input)).toEqual(inputs);
    expect(keys(lighter)).toEqual(keys(log));
    for (const candidate of lighter) expect(readEntry(candidate)).toEqual(candidate);
  });
});
