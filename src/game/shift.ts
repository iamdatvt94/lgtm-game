import type { Puzzle } from '../puzzles/types';
import type { Comparison } from './comparison';
import { BLOCKED, BROKEN, MAX_MISSES, MISS, SHIPPED, STARTING_BALANCE } from './rules';

export type Result = { misses: number } & (
  { decision: 'approved' | 'blocked' } | { decision: 'broken'; proof: Comparison }
);

export interface Shift {
  status: 'reviewing' | 'reviewed' | 'finished';
  /** `null` for practice. */
  number: number | null;
  queue: readonly Puzzle[];
  /** Decided pull requests, in queue order. */
  results: readonly Result[];
  /** Inputs that found nothing on the pull request still being reviewed. Each one was a miss. */
  tried: readonly string[];
}

export type GameState = { status: 'intro' } | Shift;

export type Action =
  | { type: 'start'; number: number | null; queue: readonly Puzzle[] }
  // A probe result can arrive late, and another tab can move the shift on. So every action names the
  // pull request that the player was looking at.
  | { type: 'miss'; puzzleId: string; input: string }
  | { type: 'break'; puzzleId: string; proof: Comparison }
  | { type: 'approve' | 'block' | 'next'; puzzleId: string }
  | { type: 'leave' };

export const INTRO: GameState = { status: 'intro' };

export function decisionChange(puzzle: Puzzle, result: Result): number {
  if (result.decision === 'broken') return BROKEN;
  if (result.decision === 'blocked') return BLOCKED;
  return puzzle.verdict === 'bug' ? -(puzzle.incidentCost ?? 0) : SHIPPED;
}

/** Everything one pull request did to the balance, wasted probes included. */
export function totalChange(puzzle: Puzzle, result: Result): number {
  return decisionChange(puzzle, result) + result.misses * MISS;
}

export function balance({ queue, results, tried }: Shift): number {
  return results.reduce(
    (sum, result, index) => sum + totalChange(queue[index]!, result),
    STARTING_BALANCE + tried.length * MISS,
  );
}

/** The most recent change to the balance, or `null` when this pull request has not caused one. */
export function lastChange(shift: Shift): number | null {
  if (shift.status === 'reviewing') return shift.tried.length > 0 ? MISS : null;
  const index = currentIndex(shift);
  return decisionChange(shift.queue[index]!, shift.results[index]!);
}

/** Index of the pull request on the desk. Meaningless once the shift is finished. */
export function currentIndex({ status, results }: Shift): number {
  return status === 'reviewing' ? results.length : results.length - 1;
}

export function isLastReview(shift: Shift): boolean {
  return shift.results.length === shift.queue.length || balance(shift) <= 0;
}

export function reduce(state: GameState, action: Action): GameState {
  switch (state.status) {
    case 'intro':
      return action.type === 'start' && action.queue.length > 0
        ? {
            status: 'reviewing',
            number: action.number,
            queue: action.queue,
            results: [],
            tried: [],
          }
        : state;
    case 'reviewing':
      return review(state, action);
    case 'reviewed':
      return action.type === 'next' && action.puzzleId === onDesk(state).id
        ? { ...state, status: isLastReview(state) ? 'finished' : 'reviewing' }
        : state;
    case 'finished':
      return action.type === 'leave' ? INTRO : state;
  }
}

const onDesk = (shift: Shift) => shift.queue[currentIndex(shift)]!;

function review(shift: Shift, action: Action): Shift {
  if (!('puzzleId' in action) || action.puzzleId !== onDesk(shift).id) return shift;
  const { tried } = shift;
  const misses = tried.length;
  const decide = (result: Result): Shift => ({
    ...shift,
    status: 'reviewed',
    results: [...shift.results, result],
    tried: [],
  });

  switch (action.type) {
    case 'approve':
      return decide({ decision: 'approved', misses });
    case 'block':
      return decide({ decision: 'blocked', misses });
    case 'break':
      return misses < MAX_MISSES
        ? decide({ decision: 'broken', misses, proof: action.proof })
        : shift;
    case 'miss': {
      if (misses >= MAX_MISSES || tried.includes(action.input)) return shift;
      const next: Shift = { ...shift, tried: [...tried, action.input] };
      return balance(next) <= 0 ? { ...next, status: 'finished' } : next;
    }
    case 'next':
      return shift;
  }
}
