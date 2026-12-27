import { expect, test } from 'vitest';
import { bug, clean } from '../../game/fixtures';
import type { DecisionOutcome, LogEntry } from '../../game/log';
import { INTRO, reduce, type Action, type GameState } from '../../game/shift';
import { en } from '../languages/en';
import { describe } from './describe';
import { companyFacts, type Facts, type Screen } from './facts';

const inWords = (facts: Facts, screen: Screen, news: boolean) =>
  describe(en.company, facts, screen, news);

const entry = (shift: number, id: string, outcome: DecisionOutcome, delta: number): LogEntry => ({
  shift,
  id,
  outcome,
  misses: 0,
  delta,
});
const facts = (entries: LogEntry[], daily: GameState = INTRO) =>
  companyFacts({ seed: 5, entries }, 'HEXERY', daily);

const queue = [bug('a', 60_000), clean('b')];
const day = (number: number, ...actions: Action[]) =>
  actions.reduce(reduce, reduce(INTRO, { type: 'start', number, queue }));
const approve = (puzzleId: string): Action => ({ type: 'approve', puzzleId });
const next = (puzzleId: string): Action => ({ type: 'next', puzzleId });
const finished = day(3, approve('a'), next('a'), approve('b'), next('b'));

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
  const start = inWords(facts([]), 'review', true);
  expect(start).toEqual({ label: 'HEXERY at night.', list: ['All the lights are on.'] });

  const outage = inWords(facts([entry(1, 'a', 'shipped-bug', -120_000)]), 'outage', true);
  expect(outage.label).toBe('HEXERY at night. Smoke is coming out of one room.');
  expect(outage.list).toEqual([
    'Some of the rooms are dark.',
    'It is raining.',
    '1 outage has left a mark.',
  ]);
  expect(inWords(facts([], finished), 'end', true).label).toBe('HEXERY at dawn.');
});

test('practice has no news, whatever its screen, because the log only has old ones', () => {
  const company = facts([entry(1, 'a', 'caught', 20_000)]);
  for (const screen of ['proof', 'receipt', 'outage'] as const) {
    expect(inWords(company, screen, false).label).toBe('HEXERY at night.');
  }
  expect(inWords(company, 'proof', true).label).toContain('A bug in a jar');
});

test('the decisions of the daily shift count when storage refused them', () => {
  const daily = day(3, approve('a'));
  const company = facts([], daily);
  expect(company.decisions).toEqual([{ id: '3/a', outcome: 'shipped-bug' }]);
  expect(company.health).toBeCloseTo(190 / 420);
  // Once they are saved, they count once.
  expect(facts([entry(3, 'a', 'shipped-bug', -60_000)], daily)).toEqual(company);
});

test('a new shift starts with its own money, and a miss waits for the decision', () => {
  const ruined = [entry(2, 'a', 'shipped-bug', -900_000)];
  expect(facts(ruined).health).toBe(0);
  expect(facts(ruined, day(3)).health).toBe(facts([]).health);
  const missed = day(3, { type: 'miss', puzzleId: 'a', input: '1' });
  expect(facts(ruined, missed).health).toBe(facts([]).health);
});

test('a shift without money ends in the dark', () => {
  const costly = [bug('a', 250_000), clean('b')];
  const closed = [approve('a'), next('a')].reduce(
    reduce,
    reduce(INTRO, { type: 'start', number: 3, queue: costly }),
  );
  expect(facts([], closed)).toMatchObject({ ended: true, health: 0 });
  expect(inWords(facts([], closed), 'end', true).label).toBe('HEXERY has closed.');
});
