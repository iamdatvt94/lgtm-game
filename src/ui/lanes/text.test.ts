import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fit, fitPair, textWidth, whole } from './text';

const texts = (a: string, b: string, max?: number) => fitPair(a, b, max).map(whole);

describe('fitPair', () => {
  it('leaves short text alone', () => {
    expect(fitPair('[1, 2]', '[1, 3]')).toEqual([
      { before: '[1, ', changed: '2', after: ']' },
      { before: '[1, ', changed: '3', after: ']' },
    ]);
    expect(fit('hello', 10)).toBe('hello');
  });

  it('cuts equal text at its end', () => {
    expect(fit('a'.repeat(100), 6.1)).toBe('aaaaaaaaa…');
  });

  it('keeps the first difference in view', () => {
    const [a, b] = texts(`${'x'.repeat(190)}old`, `${'x'.repeat(190)}new`, 6);
    expect(a).toMatch(/^…x+old$/);
    expect(b).toMatch(/^…x+new$/);
  });

  it('fits the longest code with a mark on both sides', () => {
    expect(texts('l\u{10000}\0', 'l', 8)).toEqual(['l\\u{10000}…', 'l']);
    const [a, b] = texts(`${'x'.repeat(20)}\u{10ffff}${'y'.repeat(20)}`, 'x'.repeat(20), 8);
    expect(a).toMatch(/^…x*\\u\{10ffff\}y*…$/);
    expect(b).toMatch(/^…/);
    expect(textWidth(a!)).toBeLessThanOrEqual(8);
  });

  it('shows what cannot be seen', () => {
    expect(texts('a b', 'a\u00a0b')).toEqual(['a␣b', 'a\\u00a0b']);
    expect(texts('ada', '\u0430da')).toEqual(['ada', '\\u0430da']);
    expect(texts('\u00e9', 'e\u0301')).toEqual(['\u00e9', 'e\\u0301']);
    expect(texts('x', 'x ')).toEqual(['x', 'x␣']);
    expect(texts('ab', 'a\u200bb')).toEqual(['ab', 'a\\u200bb']);
    expect(fit('\u202eabc')).toBe('\\u202eabc');
  });

  it('leaves equal text readable', () => {
    expect(fit('नमस्ते e\u0301 👍🏽')).toBe('नमस्ते e\u0301 👍🏽');
  });

  const text = fc.oneof(
    fc.string({ unit: 'binary', maxLength: 250 }),
    fc.string({
      unit: fc.constantFrom('a', 'b', ' ', '\u00a0', '\u0430', '\u0301'),
      maxLength: 250,
    }),
  );
  const width = fc.double({ min: 8, max: 60, noNaN: true });

  it('never shows two different texts the same', async () => {
    await fc.assert(
      fc.property(text, text, text, width, (start, a, b, max) => {
        fc.pre(a !== b);
        const [one, two] = texts(start + a, start + b, max);
        expect(one).not.toBe(two);
      }),
      { numRuns: 500 },
    );
  });

  it('fits the width', async () => {
    await fc.assert(
      fc.property(text, text, width, (a, b, max) => {
        for (const shown of texts(a, b, max))
          expect(textWidth(shown)).toBeLessThanOrEqual(max + 0.01);
      }),
      { numRuns: 500 },
    );
  });
});
