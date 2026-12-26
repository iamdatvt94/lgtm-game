import { describe, expect, it } from 'vitest';
import { currentDaily, isAhead } from './daily';
import { clean } from './fixtures';
import { INTRO, type Shift } from './shift';

const approved = { decision: 'approved', misses: 0 } as const;
const shift = (number: number, extra: Partial<Shift> = {}): Shift => ({
  status: 'reviewing',
  number,
  queue: [clean('a'), clean('b')],
  results: [],
  tried: [],
  ...extra,
});

it('orders every step of a shift, and shifts by number', () => {
  const steps = [
    shift(1),
    shift(1, { tried: ['1'] }),
    shift(1, { status: 'reviewed', results: [approved] }),
    shift(1, { results: [approved] }),
    shift(1, { results: [approved], tried: ['1'] }),
    shift(1, { status: 'reviewed', results: [approved, approved] }),
    shift(1, { status: 'finished', results: [approved, approved] }),
    shift(2),
  ];
  for (const [i, a] of steps.entries()) {
    for (const [j, b] of steps.entries()) expect(isAhead(a, b)).toBe(i > j);
  }
});

describe('currentDaily', () => {
  const finished = shift(5, { status: 'finished', results: [approved, approved] });
  const ongoing = shift(5, { results: [approved] });

  it('restores a saved shift', () => {
    expect(currentDaily(INTRO, ongoing, 5)).toBe(ongoing);
    expect(currentDaily(INTRO, null, 5)).toBe(INTRO);
  });

  it('takes over progress from another tab, but never loses its own', () => {
    expect(currentDaily(shift(5), ongoing, 5)).toBe(ongoing);
    expect(currentDaily(ongoing, shift(5), 5)).toBe(ongoing);
    expect(currentDaily(ongoing, null, 5)).toBe(ongoing);
  });

  it('keeps an ongoing shift after midnight and retires a finished one', () => {
    expect(currentDaily(ongoing, ongoing, 6)).toBe(ongoing);
    expect(currentDaily(INTRO, ongoing, 6)).toBe(ongoing);
    expect(currentDaily(finished, finished, 5)).toBe(finished);
    expect(currentDaily(finished, finished, 6)).toBe(INTRO);
  });
});
