import type { Result } from '../game/shift';
import type { Puzzle } from '../puzzles/types';
import type { Texts } from './languages/types';

interface Verdict {
  stamp: string;
  heading: string;
  /** Whether the company is worse off than it had to be. */
  bad: boolean;
}

export function describeVerdict({ verdict: t }: Texts, puzzle: Puzzle, result: Result): Verdict {
  const buggy = puzzle.verdict === 'bug';
  if (result.decision === 'broken') return { ...t.broken, bad: false };
  if (result.decision === 'blocked')
    return { ...(buggy ? t.blockedBug : t.blockedClean), bad: true };
  return { ...(buggy ? t.approvedBug : t.approvedClean), bad: buggy };
}
