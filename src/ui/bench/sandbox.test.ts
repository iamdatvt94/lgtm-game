import { describe, expect, test, vi } from 'vitest';
import type { JudgeResult, Outcome } from '../../engine/types';
import { compare } from '../../game/comparison';
import type { Puzzle } from '../../puzzles/types';
import { createSandbox } from './sandbox';

const puzzle = { id: 'one', exampleInput: '1', fn: 'f' } as Puzzle;
const returned = (value: string, args = '[]'): Outcome => ({ type: 'return', value, args });
const same = (input: string, expected = returned('true', `[${input}]`)): JudgeResult => ({
  kind: 'same',
  input,
  expected,
});

/** A judge with fixed answers. It writes `1` for the example, whatever the spaces around it. */
function fake(answers: Record<string, JudgeResult | Error> = {}) {
  const judge = {
    judge: vi.fn(async ({ input }: { input: string }): Promise<JudgeResult> => {
      const answer = answers[input] ?? same(input.trim());
      if (answer instanceof Error) throw answer;
      return answer;
    }),
    dispose: vi.fn(),
  };
  const sandbox = createSandbox(judge);
  const examine = (input: string, ...tried: string[]) =>
    sandbox.examine({ puzzle, input, tried: () => tried, price: '$2,000' });
  return { judge, sandbox, examine };
}

describe('examine', () => {
  test('tells a miss from the runs that are free', async () => {
    const { examine } = fake();
    expect(await examine('2')).toMatchObject({
      kind: 'missed',
      note: 'The copies match. No bug found, −$2,000.',
      spoken: 'The copies match. Both versions returned true. $2,000 charged.',
      did: ['returned', 'true'],
    });
    expect(await examine(' 2 ', '2')).toMatchObject({
      kind: 'tried',
      note: 'The copies match. You tried this before, so no charge.',
    });
    expect(await examine(' 1 ')).toMatchObject({
      kind: 'example',
      spoken: 'The copies match. Both versions returned true. This is the example, so no charge.',
    });
  });

  test('gives the reason for refused input', async () => {
    const { examine } = fake({ '{': { kind: 'invalid', reason: 'Not JavaScript.' } });
    expect(await examine('{')).toEqual({
      kind: 'refused',
      note: 'That input is not allowed. No charge.',
      reason: 'Not JavaScript.',
    });
  });

  test('a difference is a proof, also when the example cannot run', async () => {
    const { examine } = fake({
      '1': new Error('gone'),
      '3': { kind: 'different', input: '3', expected: returned('1'), actual: returned('2') },
    });
    expect(await examine('3')).toMatchObject({ kind: 'broken', comparison: { input: '3' } });
  });

  test('without the example nothing is a miss', async () => {
    const { judge, examine } = fake({ '1': new Error('gone') });
    await expect(examine('2')).rejects.toThrow('gone');
    expect(judge.dispose).toHaveBeenCalledOnce();
  });

  test('an example that the judge refuses, on a slow device, is a broken sandbox', async () => {
    const { examine } = fake({ '1': { kind: 'invalid', reason: 'Too slow.' } });
    await expect(examine('2')).rejects.toThrow('example');
  });

  test('asks for the example once, and again after it failed', async () => {
    const answers: Record<string, JudgeResult | Error> = { '1': new Error('gone') };
    const { judge, sandbox, examine } = fake(answers);
    const examples = () => judge.judge.mock.calls.filter(([{ input }]) => input === '1').length;
    sandbox.prepare(puzzle);
    await expect(examine('2')).rejects.toThrow();
    const failed = examples();
    delete answers['1'];
    await examine('2');
    await examine('3');
    expect(examples()).toBe(failed + 1);
  });

  test('says an error and an endless loop in words, and shortens long text for the ear', async () => {
    const long = `"${'x'.repeat(500)}"`;
    const { examine } = fake({
      '2': same('2', { type: 'throw', message: 'Empty list' }),
      '3': same('3', { type: 'timeout' }),
      '4': same('4', returned(long)),
    });
    expect((await examine('2')) as object).toHaveProperty(
      'spoken',
      'The copies match. Both versions threw Empty list. $2,000 charged.',
    );
    expect((await examine('3')) as object).toHaveProperty(
      'spoken',
      'The copies match. Both versions never finished. $2,000 charged.',
    );
    const found = await examine('4');
    expect(found).toMatchObject({ did: ['returned', long] });
    expect('spoken' in found && found.spoken.length).toBeLessThan(220);
  });
});

test('recall never fails, and never says that an input broke the code', async () => {
  const { sandbox } = fake({
    '3': { kind: 'different', input: '3', expected: returned('1'), actual: returned('2') },
    '4': new Error('gone'),
  });
  expect(await sandbox.recall(puzzle, '2')).toEqual({ input: '2', did: ['returned', 'true'] });
  expect(await sandbox.recall(puzzle, '3')).toBeNull();
  expect(await sandbox.recall(puzzle, '4')).toBeNull();
});

describe('a proof', () => {
  const differs = { kind: 'different', expected: returned('1'), actual: returned('2') } as const;

  test('is there at once after the run that found it', async () => {
    const { sandbox, examine } = fake({ ' 3': { ...differs, input: '3' } });
    expect(sandbox.proofOf(puzzle, '3')).toBeUndefined();
    await examine(' 3');
    expect(sandbox.proofOf(puzzle, '3')).toMatchObject({ comparison: { input: '3', actual: '2' } });
    expect(sandbox.proofOf({ ...puzzle, id: 'two' }, '3')).toBeUndefined();
  });

  test('can be run again, and is null for an input that no longer parts the lanes', async () => {
    const { sandbox } = fake({ '3': { ...differs, input: '3' }, '4': new Error('gone') });
    expect(await sandbox.prove(puzzle, '3')).toMatchObject({ comparison: { expected: '1' } });
    expect(sandbox.proofOf(puzzle, '3')).toBeDefined();
    expect(await sandbox.prove(puzzle, '2')).toBeNull();
    await expect(sandbox.prove(puzzle, '4')).rejects.toThrow('gone');
  });

  const first = { ...differs, input: '2' };
  test.each([
    ['result', { ...first, actual: returned('3') }],
    ['change to the input', { ...first, actual: returned('2', '[9]') }],
  ])('is null when it no longer gives the saved %s', async (_, now) => {
    const { sandbox } = fake({ '2': now });
    const saved = compare(first);
    expect(await sandbox.prove(puzzle, '2', saved)).toBeNull();
    // Nor does the page find it later.
    expect(sandbox.proofOf(puzzle, '2')).toBeUndefined();
    expect(await sandbox.prove(puzzle, '2', compare(now))).not.toBeNull();
  });
});
