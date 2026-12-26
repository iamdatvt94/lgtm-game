import type { Result } from '../game/shift';
import type { Puzzle } from '../puzzles/types';

interface Verdict {
  stamp: string;
  heading: string;
  /** Whether the company is worse off than it had to be. */
  bad: boolean;
}

export function describeVerdict(puzzle: Puzzle, { decision }: Result): Verdict {
  const buggy = puzzle.verdict === 'bug';
  if (decision === 'broken') {
    return { stamp: 'Broken', heading: 'You broke it before the customers did.', bad: false };
  }
  if (decision === 'blocked') {
    return {
      stamp: 'Blocked',
      heading: buggy ? 'You were right, but you had no proof.' : 'There was nothing wrong with it.',
      bad: true,
    };
  }
  return buggy
    ? { stamp: 'Incident', heading: 'You approved a bug.', bad: true }
    : { stamp: 'Shipped', heading: 'It shipped, and nothing happened.', bad: false };
}
