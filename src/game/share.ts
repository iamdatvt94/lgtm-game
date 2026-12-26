import type { Puzzle } from '../puzzles/types';
import { formatMoney } from './money';
import { balance, type Result, type Shift } from './shift';

/**
 * Red covers both a shipped bug and a block without proof. Separate symbols would tell the next
 * player which requests are buggy.
 */
function symbol(puzzle: Puzzle, result: Result | undefined): string {
  if (!result) return '⬛';
  const wrong =
    result.decision === 'blocked' || (result.decision === 'approved' && puzzle.verdict === 'bug');
  if (wrong) return '🟥';
  return result.misses > 0 ? '🟨' : '🟩';
}

export function shareText(shift: Shift, url: string): string {
  return [
    shift.number === null ? 'LGTM practice shift' : `LGTM shift ${shift.number}`,
    shift.queue.map((puzzle, index) => symbol(puzzle, shift.results[index])).join(''),
    `Final balance: ${formatMoney(balance(shift))}`,
    url,
  ].join('\n');
}
