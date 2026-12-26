import type { Outcome } from '../../engine/types';
import { clip } from '../../game/comparison';
import { formatChange, formatMoney } from '../../game/money';
import { MISS } from '../../game/rules';
import type { BenchState } from './state';

type Shown = NonNullable<BenchState['finding']>;

export const triesLeft = (left: number) => `${left} ${left === 1 ? 'try' : 'tries'} left`;

const NO_CHARGE = {
  example: 'This is the example, so no charge.',
  tried: 'You tried this before, so no charge.',
};

/** The result in one line. The first part is the news. */
export function noteOf(finding: Shown): [string, string?] {
  switch (finding.kind) {
    case 'refused':
      return ['That input is not allowed. No charge.', finding.reason];
    case 'failed':
      return ['The sandbox broke, not the code. No charge.', 'Run it again.'];
    case 'missed':
      return [`The copies match. No bug found, ${formatChange(MISS)}.`];
    case 'broken':
      return ['The copies differ.'];
    default:
      return [`The copies match. ${NO_CHARGE[finding.kind]}`];
  }
}

/** What both versions did, in two parts: `returned` and `[true, false]`. */
export const didOf = (outcome: Outcome): [string, string] =>
  outcome.type === 'return'
    ? ['returned', clip(outcome.value)]
    : outcome.type === 'throw'
      ? ['threw', clip(outcome.message)]
      : ['never finished', ''];

const MAX_SPOKEN = 120;

/** The same for a screen reader, in one piece. */
export function spokenOf(finding: Shown, left: number): string {
  if (!('result' in finding) || finding.kind === 'broken') return noteOf(finding).join(' ');
  const did = didOf(finding.result.expected).join(' ').trim();
  const value = did.length > MAX_SPOKEN ? `${did.slice(0, MAX_SPOKEN)}…` : did;
  const cost =
    finding.kind === 'missed'
      ? `${formatMoney(-MISS)} charged.${left > 0 ? ` ${triesLeft(left)}.` : ''}`
      : NO_CHARGE[finding.kind];
  return `The copies match. Both versions ${value}. ${cost}`;
}
