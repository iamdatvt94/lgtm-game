import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { drawInput, parseArgs, type Drawing } from '../../drawings';
import { lanesOf } from './model';
import { SCENARIOS } from './preview/scenarios';
import { isPrint, isSketch } from './valid';

const junk = fc.oneof(
  fc.anything(),
  fc.record(
    {
      kind: fc.constantFrom(
        'timeline',
        'bars',
        'spans',
        'dial',
        'units',
        'cells',
        'marks',
        'list',
        'token',
      ),
      at: fc.anything(),
      values: fc.anything(),
      list: fc.anything(),
      marks: fc.anything(),
      items: fc.anything(),
      text: fc.anything(),
      rows: fc.anything(),
    },
    { requiredKeys: ['kind'] },
  ),
);

describe('junk from a drawing', () => {
  it('accepts every drawing of the preview', () => {
    for (const [name, { result, names, drawing }] of Object.entries(SCENARIOS)) {
      const args = parseArgs(result.input);
      if (name !== 'junk' && args)
        expect(isSketch(drawInput(drawing, args, names)), name).toBe(true);
    }
  });

  it('refuses what cannot be drawn', () => {
    for (const bad of [
      null,
      undefined,
      {},
      { kind: 'toString' },
      { kind: 'bars', values: [] },
      { kind: 'bars', values: [NaN] },
      { kind: 'bars', values: [1, , 2] }, // oxlint-disable-line no-sparse-arrays
      { kind: 'dial', of: 0, marks: [] },
      { kind: 'spans', list: [[5, 1]] },
      { kind: 'units', count: 1e9, sizes: [1], unit: 'a', container: 'b' },
      Object.defineProperty({}, 'kind', {
        get: () => {
          throw new Error('no');
        },
      }),
    ]) {
      expect(isSketch(bad)).toBe(false);
    }
    expect(isPrint({ kind: 'token', text: 5 })).toBe(false);
    expect(isPrint({ kind: 'token', text: 'a', icon: 'cat' })).toBe(false);
    expect(isPrint({ kind: 'list', items: [] })).toBe(false);
  });

  it('still parts the lanes', () => {
    fc.assert(
      fc.property(junk, junk, (one, two) => {
        const prints = [one, two];
        const drawing: Drawing = { output: () => prints.shift() as never };
        const lanes = lanesOf(SCENARIOS['value-split']!.result, drawing);
        expect(lanes.at).not.toBeNull();
      }),
    );
  });
});
