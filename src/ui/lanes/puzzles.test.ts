import { beforeAll, describe, expect, it } from 'vitest';
import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { loadQuickJS } from '../../engine/quickjs';
import { judge } from '../../engine/sandbox';
import { puzzles } from '../../puzzles';
import { lanesOf, type LanesResult } from './model';
import { fitPair, whole } from './text';

let quickjs: QuickJSWASMModule;
beforeAll(async () => {
  quickjs = await loadQuickJS();
});

function run(id: string, input?: string): LanesResult {
  const puzzle = puzzles.find((one) => one.id === id)!;
  const text = input ?? ('breakingInput' in puzzle ? puzzle.breakingInput : puzzle.exampleInput);
  const result = judge(quickjs, { ...puzzle, input: text });
  if (result.kind === 'invalid') throw new Error(result.reason);
  return result;
}

describe('the lanes of the real puzzles', () => {
  const bugs = puzzles.filter(({ verdict }) => verdict === 'bug').map(({ id }) => id);

  it.each(bugs)('%s parts, and shows two different things', (id) => {
    const lanes = lanesOf(run(id));
    expect(lanes.at).not.toBeNull();
    if (lanes.kind !== 'text') {
      expect(lanes.old[lanes.at!]?.text).not.toBe(lanes.new[lanes.at!]?.text);
      return;
    }
    const text = ({ lead, text: value }: typeof lanes.old) => (lead?.long ?? '') + value;
    const [a, b] = fitPair(text(lanes.old), text(lanes.new), 15).map(whole);
    expect(a).not.toBe(b);
  });

  it('parts at the start when only the prints are equal', () => {
    const result = run('rate-limit', `[0, 50, ${'55, '.repeat(26)}60, 61], 2`);
    expect(result.kind).toBe('different');
    const lanes = lanesOf(result);
    expect(lanes).toMatchObject({ kind: 'text', at: 0 });
    if (lanes.kind !== 'text') return;
    // The rows show the part of the source where the results differ.
    const [a, b] = fitPair(lanes.old.text, lanes.new.text, 20);
    expect([a.changed, b.changed]).toEqual(['false', 'true']);
    expect([whole(a), whole(b)]).toEqual([
      expect.stringMatching(/false\]$/),
      expect.stringMatching(/true\]$/),
    ]);
  });

  it('says that the new code changed its input when the results are equal', () => {
    const lanes = lanesOf(run('leaderboard-page'));
    expect(lanes).toMatchObject({
      kind: 'text',
      at: 0,
      old: { lead: { long: 'Input still ' } },
      new: { lead: { long: 'Input now ' } },
    });
  });
});
