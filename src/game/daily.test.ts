import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { currentDaily, isAhead, isFromFuture } from './daily';
import { clean } from './fixtures';
import { INTRO, type GameState, type Shift } from './shift';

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

describe('a shift from the future', () => {
  const today = 5;
  const done = { status: 'finished', results: [approved, approved] } as const;
  const report = (number: number) => shift(number, done);
  const begun = (number: number) => shift(number, { results: [approved] });

  it.each([today, today + 1])('is kept when its number is %i and today is 5', (number) => {
    for (const kept of [report(number), begun(number)]) {
      expect(isFromFuture(kept, today)).toBe(false);
      expect(currentDaily(INTRO, kept, today)).toBe(kept);
      expect(currentDaily(kept, null, today)).toBe(kept);
      expect(currentDaily(kept, kept, today)).toBe(kept);
    }
  });

  it.each([today + 2, today + 300, Number.MAX_SAFE_INTEGER])(
    'is absent when its number is %i and today is 5',
    (number) => {
      for (const gone of [report(number), begun(number)]) {
        expect(isFromFuture(gone, today)).toBe(true);
        expect(currentDaily(INTRO, gone, today)).toBe(INTRO);
        expect(currentDaily(gone, null, today)).toBe(INTRO);
        expect(currentDaily(gone, gone, today)).toBe(INTRO);
      }
    },
  );

  it('is there again when the clock agrees with it', () => {
    const [late, ongoing] = [report(300), begun(300)];
    expect(currentDaily(INTRO, late, 299)).toBe(late);
    expect(currentDaily(INTRO, ongoing, 300)).toBe(ongoing);
  });

  it("does not hide today's shift, saved or in this tab", () => {
    const [started, ongoing] = [shift(today), begun(today)];
    expect(currentDaily(started, report(300), today)).toBe(started);
    expect(currentDaily(ongoing, begun(300), today)).toBe(ongoing);
    // A tab that still shows the report of the wrong day takes over what another tab started.
    expect(currentDaily(report(300), started, today)).toBe(started);
    expect(currentDaily(begun(300), report(today - 1), today)).toBe(INTRO);
  });

  it('never counts a practice shift', () => {
    expect(isFromFuture(shift(0, { number: null }), -100)).toBe(false);
  });

  /** `currentDaily` as it was before shifts from the future were treated as absent. */
  const before = (state: GameState, saved: Shift | null, now: number): GameState => {
    const chosen = saved && (state.status === 'intro' || isAhead(saved, state)) ? saved : state;
    return chosen.status === 'finished' && chosen.number! < now ? INTRO : chosen;
  };
  const day = fc.integer({ min: -1_000, max: 1_000_000 });
  const step = fc.constantFrom<Partial<Shift>>({}, { tried: ['1'] }, { results: [approved] }, done);
  /** A shift whose number is `today` plus a distance from `ahead`. */
  const shiftAt = (ahead: fc.Arbitrary<number>) =>
    fc.tuple(ahead, step).map(
      ([distance, extra]) =>
        (now: number) =>
          shift(now + distance, extra),
    );
  const real = shiftAt(fc.integer({ min: -1_000, max: 1 }));
  const future = shiftAt(fc.integer({ min: 2, max: 1_000_000 }));
  const intro = fc.constant(() => INTRO);
  const none = fc.constant(() => null);

  it('changes nothing for shifts up to tomorrow, whatever the day', async () => {
    await fc.assert(
      fc.property(day, fc.oneof(intro, real), fc.oneof(none, real), (now, makeState, makeSaved) => {
        const [state, saved] = [makeState(now), makeSaved(now)];
        expect(currentDaily(state, saved, now)).toBe(before(state, saved, now));
      }),
    );
  });

  it('shows what is left when the shifts from the future are taken away', async () => {
    const mine = fc.oneof(intro, real, future);
    const theirs = fc.oneof(none, real, future);
    await fc.assert(
      fc.property(day, mine, theirs, (now, makeState, makeSaved) => {
        const [state, saved] = [makeState(now), makeSaved(now)];
        const gone = (daily: Shift) => daily.number! >= now + 2;
        const stateLeft = state.status !== 'intro' && gone(state) ? INTRO : state;
        const savedLeft = saved && gone(saved) ? null : saved;
        const shown = currentDaily(state, saved, now);
        expect(shown).toBe(before(stateLeft, savedLeft, now));
        if (shown.status !== 'intro') expect(shown.number).toBeLessThanOrEqual(now + 1);
      }),
    );
  });
});
