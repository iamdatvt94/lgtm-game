import { random } from '../random';
import type { Outcome, WorldDecision, WorldState } from '../types';

const SHIFT = 8;

/** Decision ids as the game writes them: the shift, then the puzzle. */
function history(shifts: number, outcomes: (index: number) => Outcome): WorldDecision[] {
  return Array.from({ length: shifts * SHIFT }, (_, index) => ({
    id: `${Math.floor(index / SHIFT)}/puzzle-${index % SHIFT}`,
    outcome: outcomes(index),
  }));
}

/** A reviewer who is usually right. */
function played(shifts: number): WorldDecision[] {
  const luck = random('played');
  return history(shifts, () => {
    const roll = luck();
    return roll < 0.5 ? 'caught' : roll < 0.83 ? 'shipped-clean' : roll < 0.94 ? 'shipped-bug' : 'blocked';
  });
} // prettier-ignore

const cycle = (outcomes: readonly Outcome[]) => (index: number) =>
  outcomes[index % outcomes.length]!;

export const scenarios = {
  fresh: { health: 0.6, decisions: [] },
  thriving: { health: 1, decisions: history(3, cycle(['caught', 'caught', 'shipped-clean'])) },
  wrecked: {
    health: 0.12,
    decisions: history(1, cycle(['shipped-bug', 'shipped-bug', 'blocked', 'shipped-bug'])),
  },
  'day-1': { health: 0.7, decisions: played(1) },
  'day-7': { health: 0.8, decisions: played(7) },
  'day-30': { health: 0.85, decisions: played(30) },
  'day-60': { health: 0.9, decisions: played(60) },
  survived: { health: 0.8, decisions: played(1), ended: true },
  bankrupt: { health: 0, decisions: history(1, cycle(['shipped-bug', 'blocked'])), ended: true },
} satisfies Record<string, Omit<WorldState, 'seed'>>;

export type Scenario = keyof typeof scenarios;
