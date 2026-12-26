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
  /** Misses on the pull request still being reviewed. */
  misses: number;
}

export type GameState = { status: 'intro' } | Shift;

export type Action =
  | { type: 'start'; number: number | null; queue: readonly Puzzle[] }
  /** Probe results arrive late, so they name the pull request they belong to. */
  | { type: 'miss'; puzzleId: string }
  | { type: 'break'; puzzleId: string; proof: Comparison }
  | { type: 'approve' }
  | { type: 'block' }
  | { type: 'next' }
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

export function balance({ queue, results, misses }: Shift): number {
  return results.reduce(
    (sum, result, index) => sum + totalChange(queue[index]!, result),
    STARTING_BALANCE + misses * MISS,
  );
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
            misses: 0,
          }
        : state;
    case 'reviewing':
      return review(state, action);
    case 'reviewed':
      return action.type === 'next'
        ? { ...state, status: isLastReview(state) ? 'finished' : 'reviewing' }
        : state;
    case 'finished':
      return action.type === 'leave' ? INTRO : state;
  }
}

function review(shift: Shift, action: Action): Shift {
  const { misses } = shift;
  const decide = (result: Result): Shift => ({
    ...shift,
    status: 'reviewed',
    results: [...shift.results, result],
    misses: 0,
  });

  switch (action.type) {
    case 'approve':
      return decide({ decision: 'approved', misses });
    case 'block':
      return decide({ decision: 'blocked', misses });
    case 'miss':
    case 'break': {
      const onDesk = shift.queue[currentIndex(shift)]!;
      if (action.puzzleId !== onDesk.id || misses >= MAX_MISSES) return shift;
      if (action.type === 'break') {
        return decide({ decision: 'broken', misses, proof: action.proof });
      }
      const next: Shift = { ...shift, misses: misses + 1 };
      return balance(next) <= 0 ? { ...next, status: 'finished' } : next;
    }
    default:
      return shift;
  }
}
