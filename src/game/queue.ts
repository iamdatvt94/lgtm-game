import type { Puzzle } from '../puzzles/types';
import { EPOCH, SHIFT_LENGTH } from './rules';

const DAY_MS = 86_400_000;

export function shiftNumber(now: Date): number {
  return Math.floor((now.getTime() - EPOCH) / DAY_MS) + 1;
}

/** The same shift number gives the same queue to everyone. */
export function dailyQueue(puzzles: readonly Puzzle[], number: number): Puzzle[] {
  return shuffledQueue(puzzles, mulberry32(number));
}

export function shuffledQueue(puzzles: readonly Puzzle[], random: () => number): Puzzle[] {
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
