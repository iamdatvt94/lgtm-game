import { describe, expect, it } from 'vitest';
import { costOf, spokenOf } from './bench/words';
import { en } from './languages/en';
import { texts as ja } from './languages/ja/texts';
import { texts as vi } from './languages/vi/texts';
import { texts as zh } from './languages/zh-Hans/texts';
import { storyOf } from './museum/exhibits';
import { sentences } from './sentences';

const outcome = { type: 'return', value: '1', args: '' } as const;
const escaped = { how: 'escaped', shift: 3, misses: 0, delta: -120_000 } as Parameters<
  typeof storyOf
>[1];

describe('sentences', () => {
  it('writes English as before', () => {
    expect(sentences(en.bench.match, costOf(en.bench, 'missed', '$2,000'))).toBe(
      'The copies match. No bug found, −$2,000.',
    );
    expect(spokenOf(en.bench, 'missed', '$2,000', outcome, 2)).toBe(
      'The copies match. Both versions returned 1. $2,000 charged. 2 tries left.',
    );
    expect(storyOf(en.museum, escaped)).toBe('Escaped in shift 3. It cost $120,000.');
    expect(sentences(en.museum.count(6, 0), en.museum.onlyHere)).toBe(
      '6 caught, 0 escaped. Kept in this browser only.',
    );
    expect(sentences(en.report.sameRequests, en.report.nextShift)).toBe(
      `${en.report.sameRequests} ${en.report.nextShift}`,
    );
  });

  it('keeps the space in Vietnamese', () => {
    expect(sentences(vi.museum.count(6, 0), vi.museum.onlyHere)).toBe(
      `${vi.museum.count(6, 0)} ${vi.museum.onlyHere}`,
    );
  });

  it('puts no space after a full-width mark', () => {
    expect(sentences('同じです。', '次へ。')).toBe('同じです。次へ。');
    for (const { bench, museum, report } of [ja, zh])
      for (const text of [
        sentences(bench.match, costOf(bench, 'missed', '$2,000')),
        spokenOf(bench, 'missed', '$2,000', outcome, 2),
        storyOf(museum, escaped),
        sentences(museum.count(6, 0), museum.onlyHere),
        sentences(report.sameRequests, report.nextShift),
      ])
        expect(text).not.toMatch(/[。！？] /);
  });

  it('leaves out what is not there', () => {
    expect(sentences(false, 'One.', '', 'Two.')).toBe('One. Two.');
    expect(sentences(false)).toBe('');
  });
});
