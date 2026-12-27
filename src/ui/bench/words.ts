import type { Outcome } from '../../engine/types';
import { clip } from '../../game/comparison';
import type { Texts } from '../languages/types';
import { sentences } from '../sentences';
import type { MatchKind } from './sandbox';

type Bench = Texts['bench'];

/** What a run without a proof cost. `price` is what a miss costs. */
export const costOf = (t: Bench, kind: MatchKind, price: string): string =>
  kind === 'missed' ? t.missed(price) : t[kind];

/** What both versions did, for the note of an old input. */
export function clueOf(t: Bench, outcome: Outcome): string {
  if (outcome.type === 'timeout') return t.clueNeverFinished;
  return outcome.type === 'return'
    ? t.clueReturned(clip(outcome.value))
    : t.clueThrew(clip(outcome.message));
}

const MAX_SPOKEN = 120;
const short = (text: string) => (text.length > MAX_SPOKEN ? `${text.slice(0, MAX_SPOKEN)}…` : text);

/** The whole result for a screen reader. `left` is how many tries are left. */
export function spokenOf(
  t: Bench,
  kind: MatchKind,
  price: string,
  outcome: Outcome,
  left: number,
): string {
  const did =
    outcome.type === 'timeout'
      ? t.spokenNeverFinished
      : outcome.type === 'return'
        ? t.spokenReturned(short(outcome.value))
        : t.spokenThrew(short(outcome.message));
  const cost = kind === 'missed' ? t.charged(price) : t[kind];
  const tries = kind === 'missed' && left > 0 && t.spokenTriesLeft(left);
  return sentences(t.match, did, cost, tries);
}
