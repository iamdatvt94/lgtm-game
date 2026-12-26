import type { Puzzle } from '../puzzles/types';
import { EPOCH, SHIFT_LENGTH } from './rules';

const DAY_MS = 86_400_000;

export function shiftNumber(now: Date): number {
  return Math.floor((now.getTime() - EPOCH) / DAY_MS) + 1;
}

/**
 * The puzzles that shift `number` may use, sorted by id. Neither the order of `puzzles` nor a
 * puzzle that starts later can change the result. Before launch, the set is that of shift 1.
 */
export function puzzlesInEffect(puzzles: readonly Puzzle[], number: number): Puzzle[] {
  return puzzles
    .filter(
      ({ since, retired }) =>
        since <= Math.max(number, 1) && (retired === undefined || retired > number),
    )
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** The same shift number gives the same queue to everyone. */
export function dailyQueue(puzzles: readonly Puzzle[], number: number): Puzzle[] {
  return draw(puzzlesInEffect(puzzles, number), mulberry32(number));
}

/**
 * A practice queue. It draws from the puzzles of shift `number`, so it cannot reveal a future one.
 * Only the default reads the clock: the interface does not pass today's shift yet.
 */
export function shuffledQueue(
  puzzles: readonly Puzzle[],
  random: () => number,
  number = shiftNumber(new Date()),
): Puzzle[] {
  return draw(puzzlesInEffect(puzzles, number), random);
}

function draw(puzzles: readonly Puzzle[], random: () => number): Puzzle[] {
  const items = [...puzzles];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items.slice(0, SHIFT_LENGTH);
}

/** Small seeded generator. Math.random cannot be seeded. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
