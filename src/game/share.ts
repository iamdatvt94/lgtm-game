import type { Puzzle } from '../puzzles/types';
import type { Result, Shift } from './shift';

function symbol(puzzle: Puzzle, result: Result | undefined): string {
  const right =
    result?.decision === 'broken' ||
    (result?.decision === 'approved' && puzzle.verdict === 'clean');
  if (!right) return '🟥';
  return result.misses > 0 ? '🟨' : '🟩';
}

/**
 * Everyone reviews the same requests in the same order, so this must not hint at which are buggy.
 * Red therefore covers a shipped bug, a block without proof and a request never reached, and there
 * is no money: amounts and an early end both point at the incidents.
 */
export function shareText(shift: Shift, url: string): string {
  const symbols = shift.queue.map((puzzle, index) => symbol(puzzle, shift.results[index]));
  const right = symbols.filter((each) => each !== '🟥').length;
  const name = shift.number === null ? 'practice shift' : `shift ${shift.number}`;
  return [`LGTM ${name}: ${right} of ${symbols.length} right`, symbols.join(''), url].join('\n');
}
