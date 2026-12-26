import { expect, test } from 'vitest';
import type { DecisionOutcome, LogEntry } from '../../game/log';
import { describe as inWords } from './describe';
import { companyFacts } from './facts';

const entry = (shift: number, id: string, outcome: DecisionOutcome, delta: number): LogEntry => ({
  shift,
  id,
  outcome,
  misses: 0,
  delta,
});
const facts = (entries: LogEntry[], end: 'survived' | 'bankrupt' | null = null) =>
  companyFacts({ seed: 5, entries }, 'HEXERY', end);

test('a new company is well, and a night of caught bugs makes it thrive', () => {
  expect(facts([]).health).toBeCloseTo(0.6, 1);
  const best = Array.from({ length: 8 }, (_, index) => entry(1, `${index}`, 'caught', 20_000));
  expect(facts(best).health).toBeGreaterThan(0.95);
});

test('health is the balance of the latest night, and stays between 0 and 1', () => {
  const [bad, good] = [entry(1, 'a', 'shipped-bug', -900_000), entry(2, 'a', 'caught', 20_000)];
  expect(facts([bad]).health).toBe(0);
  expect(facts([bad, good]).health).toBe(facts([good]).health);
  expect(facts([entry(1, 'a', 'caught', 9_000_000)]).health).toBe(1);
});

test('a decision is known by its shift and its puzzle', () => {
  const log = [entry(1, 'a', 'caught', 0), entry(9, 'a', 'blocked', 0)];
  expect(facts(log).decisions).toEqual([
    { id: '1/a', outcome: 'caught' },
    { id: '9/a', outcome: 'blocked' },
  ]);
});

test('the words follow the log', () => {
  const start = inWords(facts([]), 'review');
  expect(start).toEqual({ label: 'HEXERY at night.', list: ['All the lights are on.'] });

  const outage = inWords(facts([entry(1, 'a', 'shipped-bug', -120_000)]), 'outage');
  expect(outage.label).toBe('HEXERY at night. Smoke is coming out of one room.');
  expect(outage.list).toEqual([
    'Some of the rooms are dark.',
    'It is raining.',
    '1 outage has left a mark.',
  ]);
  expect(inWords(facts([], 'bankrupt'), 'end').label).toBe('HEXERY has closed.');
  expect(inWords(facts([], 'survived'), 'end').label).toBe('HEXERY at dawn.');
});
