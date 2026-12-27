import type { GameState, Shift } from './shift';
import { INTRO } from './shift';

const STATUS_ORDER = ['reviewed', 'reviewing', 'finished'];

/** Whether `a` is a later shift than `b`, or the same shift played further. */
export function isAhead(a: Shift, b: Shift): boolean {
  const steps = [
    a.number! - b.number!,
    a.results.length - b.results.length,
    a.tried.length - b.tried.length,
    STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status),
  ];
  return (steps.find((step) => step !== 0) ?? 0) > 0;
}

/**
 * Whether `shift` has a number above `today` plus one. Only a clock that was wrong gives a shift such
 * a number, so the shift is treated as absent. A clock that runs a little ahead of UTC midnight gives
 * tomorrow's number, and that shift is kept.
 */
export function isFromFuture(shift: Shift, today: number): boolean {
  return shift.number !== null && shift.number > today + 1;
}

/**
 * The daily shift to show, given what this tab has, what any tab saved and today's number.
 * An unfinished shift stays playable after midnight. A finished one makes way for the next.
 * A shift from the future is not there, in this tab or in the save, so today's shift can start.
 */
export function currentDaily(state: GameState, saved: Shift | null, today: number): GameState {
  const mine = state.status !== 'intro' && isFromFuture(state, today) ? INTRO : state;
  const theirs = saved && !isFromFuture(saved, today) ? saved : null;
  const shift = theirs && (mine.status === 'intro' || isAhead(theirs, mine)) ? theirs : mine;
  return shift.status === 'finished' && shift.number! < today ? INTRO : shift;
}
