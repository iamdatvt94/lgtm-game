import type { LogEntry } from '../../game/log';
import { formatMoney } from '../../game/money';
import type { Puzzle } from '../../puzzles/types';

/** One bug on the wall. Everything here may show before a press, except `puzzle` and `input`. */
export interface Exhibit {
  /** `shift/id`, as the log identifies a decision. */
  key: string;
  puzzle: Puzzle;
  how: 'caught' | 'escaped';
  /** For example `Caught in shift 9 on try 2.` */
  story: string;
  /** The input that caught it, when the log still has it. */
  input?: string;
}

function storyOf({ outcome, shift, misses, delta }: LogEntry): string {
  if (outcome === 'caught') return `Caught in shift ${shift} on try ${misses + 1}.`;
  const escaped = `Escaped in shift ${shift}.`;
  // An old or damaged entry can hold any number. Then the exhibit does not talk about money.
  if (delta >= 0) return escaped;
  return `${escaped} It cost ${formatMoney(-delta)}${misses > 0 ? ', misses included' : ''}.`;
}

/**
 * The bugs in the log, one per puzzle and latest first. `entries` are in the order of the log. An
 * entry about a puzzle that this build does not have, or that has no bug, has nothing to show.
 */
export function exhibitsOf(entries: readonly LogEntry[], puzzles: readonly Puzzle[]): Exhibit[] {
  const waiting = new Map(
    puzzles.filter(({ verdict }) => verdict === 'bug').map((puzzle) => [puzzle.id, puzzle]),
  );
  const exhibits: Exhibit[] = [];
  for (const entry of entries.toReversed()) {
    const { id, outcome, input } = entry;
    if (outcome !== 'caught' && outcome !== 'shipped-bug') continue;
    const puzzle = waiting.get(id);
    if (!puzzle) continue;
    // Only the latest decision about a puzzle hangs.
    waiting.delete(id);
    exhibits.push({
      key: `${entry.shift}/${id}`,
      puzzle,
      how: outcome === 'caught' ? 'caught' : 'escaped',
      story: storyOf(entry),
      ...(outcome === 'caught' && input !== undefined && { input }),
    });
  }
  return exhibits;
}
