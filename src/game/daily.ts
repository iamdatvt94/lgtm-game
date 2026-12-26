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
 * The daily shift to show, given what this tab has, what any tab saved and today's number.
 * An unfinished shift stays playable after midnight. A finished one makes way for the next.
 */
export function currentDaily(state: GameState, saved: Shift | null, today: number): GameState {
  const shift = saved && (state.status === 'intro' || isAhead(saved, state)) ? saved : state;
  return shift.status === 'finished' && shift.number! < today ? INTRO : shift;
}
