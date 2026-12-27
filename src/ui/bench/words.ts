import type { Outcome } from '../../engine/types';
import { clip } from '../../game/comparison';

export type MatchKind = 'example' | 'tried' | 'missed';

const FREE = {
  example: 'This is the example, so no charge.',
  tried: 'You tried this before, so no charge.',
};

/** The result in one line. `price` is what a miss costs. */
export const noteOf = (kind: MatchKind, price: string): string =>
  `The copies match. ${kind === 'missed' ? `No bug found, −${price}.` : FREE[kind]}`;

/** What both versions did, in two parts: `returned` and `[true, false]`. */
export const didOf = (outcome: Outcome): [string, string] =>
  outcome.type === 'return'
    ? ['returned', clip(outcome.value)]
    : outcome.type === 'throw'
      ? ['threw', clip(outcome.message)]
      : ['never finished', ''];

const MAX_SPOKEN = 120;

/** The same for a screen reader. The bench adds how many tries are left. */
export function spokenOf(kind: MatchKind, price: string, outcome: Outcome): string {
  const [verb, value] = didOf(outcome);
  const short = value.length > MAX_SPOKEN ? `${value.slice(0, MAX_SPOKEN)}…` : value;
  const cost = kind === 'missed' ? `${price} charged.` : FREE[kind];
  return `The copies match. Both versions ${`${verb} ${short}`.trim()}. ${cost}`;
}
