import { describe, expect, test } from 'vitest';
import { compare } from '../../game/comparison';
import type { Finding } from './sandbox';
import { reduceBench, startOf, type BenchAction, type BenchState } from './state';

const ran = (kind: 'missed' | 'example' | 'tried' | 'broken'): Finding => {
  const expected = { type: 'return', value: '1', args: '[5]' } as const;
  const result = { kind: 'same', input: '5', expected } as const;
  const shared = { note: '', result, comparison: compare(result) };
  return kind === 'broken'
    ? { kind, ...shared }
    : { kind, spoken: '', did: ['returned', '1'], ...shared };
};
const refused: Finding = { kind: 'refused', note: 'No.', reason: 'Too long.' };
const play = (...actions: BenchAction[]): BenchState => actions.reduce(reduceBench, startOf('5'));
const run: BenchAction = { type: 'run' };
const found = (finding: Finding): BenchAction => ({ type: 'found', finding });
const shown: BenchAction = { type: 'shown' };

describe('the bench', () => {
  test('is busy from the press until the lanes have shown the result', () => {
    expect(play().phase).toBe('ready');
    expect(play(run).phase).toBe('running');
    expect(play(run, found(ran('missed'))).phase).toBe('printing');
    expect(play(run, found(ran('missed')), shown).phase).toBe('ready');
  });

  test('counts each run that ends, because the buttons lock for a moment then', () => {
    expect(play(run).runs).toBe(0);
    expect(play(run, found(ran('example'))).runs).toBe(0);
    expect(play(run, found(ran('example')), shown).runs).toBe(1);
    expect(play(run, found(refused)).runs).toBe(1);
    expect(play(run, found(refused), run, found(ran('missed')), shown).runs).toBe(2);
  });

  test('stays busy after a proof, because another screen follows', () => {
    const state = play(run, found(ran('broken')), shown);
    expect(state.phase).toBe('leaving');
    expect(reduceBench(state, run)).toBe(state);
    expect(reduceBench(state, { type: 'decide' })).toBe(state);
  });

  test.each([
    ['running', play(run)],
    ['printing', play(run, found(ran('missed')))],
    ['leaving', play({ type: 'decide' })],
  ])('ignores a run and a decision while it is %s', (_, state) => {
    expect(reduceBench(state, run)).toBe(state);
    expect(reduceBench(state, { type: 'decide' })).toBe(state);
  });

  test('has nothing to print for refused input', () => {
    const state = play(run, found(refused));
    expect(state).toMatchObject({ phase: 'ready', finding: refused, known: {} });
  });

  test('ignores a result and an end that nobody waits for', () => {
    expect(play(found(ran('missed')))).toEqual(play());
    expect(play(shown)).toEqual(play());
    expect(play(run, shown)).toEqual(play(run));
  });

  test('typing clears an old result, but never the one that is printing', () => {
    const edit: BenchAction = { type: 'edit', input: '6' };
    expect(play(run, found(refused), edit)).toMatchObject({ input: '6', finding: null });
    const printing = play(run, found(ran('missed')), edit);
    expect(printing).toMatchObject({ input: '6', phase: 'printing' });
    expect(printing.finding).not.toBeNull();
    expect(play(run, edit)).toMatchObject({ input: '6', phase: 'running' });
  });

  test('remembers what an input did, and not that it broke the code', () => {
    expect(play(run, found(ran('missed'))).known).toEqual({
      '5': { input: '5', did: ['returned', '1'] },
    });
    expect(play(run, found(ran('broken'))).known).toEqual({});
  });
});
