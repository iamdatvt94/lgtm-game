import { entriesOf, mergeEntries, type DecisionLog } from '../../game/log';
import { STARTING_BALANCE } from '../../game/rules';
import { balance, type GameState } from '../../game/shift';
import type { WorldState } from '../../world';

export type Screen = 'intro' | 'review' | 'proof' | 'receipt' | 'outage' | 'end' | 'museum';
type Ending = 'survived' | 'bankrupt' | null;
export type Facts = WorldState & { name: string };

/** A night this good is as well as a company can do: about eight caught bugs. */
const THRIVING = 420_000;

/**
 * What the 3D company is told. Everything comes from decisions, so nothing here can know about the
 * request on the desk. The decisions of the daily shift count even when storage refused them. A
 * shift that has started brings its own balance; until then the company is as the last night left it.
 */
export function companyFacts(
  { seed, entries: saved }: DecisionLog,
  name: string,
  daily: GameState,
): Facts {
  const started = daily.status !== 'intro';
  const entries = started ? mergeEntries(saved, entriesOf(daily)) : saved;
  const night = started ? daily.number : entries.at(-1)?.shift;
  const end = endingOf(daily);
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

function endingOf(daily: GameState): Ending {
  if (daily.status !== 'finished') return null;
  return balance(daily) > 0 ? 'survived' : 'bankrupt';
}
