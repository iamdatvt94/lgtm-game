import type { DecisionLog } from '../../game/log';
import { STARTING_BALANCE } from '../../game/rules';
import { balance, type GameState } from '../../game/shift';
import type { WorldState } from '../../world';

export type Screen = 'intro' | 'review' | 'proof' | 'receipt' | 'outage' | 'end';
type Ending = 'survived' | 'bankrupt' | null;
export type Facts = WorldState & { name: string };

/** A night this good is as well as a company can do: about eight caught bugs. */
const THRIVING = 420_000;

/**
 * What the 3D company is told. Everything comes from the saved log, so nothing here can know about
 * the request on the desk. The end of a shift is the one fact the log does not hold.
 */
export function companyFacts({ seed, entries }: DecisionLog, name: string, end: Ending): Facts {
  const night = entries.at(-1)?.shift;
  const earned = entries.reduce(
    (sum, { shift, delta }) => (shift === night ? sum + delta : sum),
    STARTING_BALANCE,
  );
  return {
    seed,
    name,
    health: end === 'bankrupt' ? 0 : Math.min(1, Math.max(0, earned / THRIVING)),
    decisions: entries.map(({ shift, id, outcome }) => ({ id: `${shift}/${id}`, outcome })),
    ended: end !== null,
  };
}

export function endingOf(daily: GameState): Ending {
  if (daily.status !== 'finished') return null;
  return balance(daily) > 0 ? 'survived' : 'bankrupt';
}
