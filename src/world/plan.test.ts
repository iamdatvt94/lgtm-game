import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import {
  CASE_SIZE,
  DAMAGE,
  GROWTH,
  PAPER_SIZE,
  planHistory,
  planLayout,
  planLook,
  ROOMS,
} from './plan';
import type { Outcome, WorldDecision } from './types';

const decide = (outcomes: readonly Outcome[]): WorldDecision[] =>
  outcomes.map((outcome, index) => ({ id: `${index >> 3}/${index % 8}`, outcome }));
const repeat = (outcome: Outcome, count: number) =>
  decide(Array.from({ length: count }, () => outcome));
const kinds = (decisions: WorldDecision[]) => planHistory(decisions).marks.map(({ kind }) => kind);

const anyOutcome = fc.constantFrom<Outcome>('caught', 'shipped-clean', 'shipped-bug', 'blocked');
const anySeed = fc.integer({ min: 0, max: 2 ** 32 - 1 });

test('a seed always plans the same company, and other seeds plan others', async () => {
  await fc.assert(
    fc.property(anySeed, (seed) => {
      expect(planLayout(seed)).toEqual(planLayout(seed));
    }),
  );
  const companies = Array.from({ length: 200 }, (_, seed) => JSON.stringify(planLayout(seed)));
  expect(new Set(companies).size).toBe(200);
});

test('neighbouring seeds do not run related companies', () => {
  const layouts = Array.from({ length: 200 }, (_, seed) => planLayout(seed));
  const towerLeft = layouts.map(({ storeys }) => storeys[2]!.x === storeys[1]!.x);
  const changes = towerLeft.filter((left, seed) => left !== towerLeft[seed - 1]).length;
  expect(changes).toBeGreaterThan(70);
  expect(changes).toBeLessThan(130);
});

test('a known seed keeps its company across releases', () => {
  const { name, rooms, towerRoof, pet, growth, damage } = planLayout(1);
  expect({ name, office: rooms.office.x, towerRoof, pet, growth, damage }).toEqual({
    name: 'LOOPOPS',
    office: 0,
    towerRoof: 'sawtooth',
    pet: 'vacuum',
    growth: [
      'vines',
      'beehive',
      'solar',
      'lights',
      'greenhouse',
      'duck',
      'planter',
      'parasol',
      'tree',
      'flag',
    ],
    damage: [
      'shipping-wall',
      'roof',
      'agents-wall',
      'rack-right',
      'rack-left',
      'lab-window',
      'archive-leak',
    ],
  });
});

test('rooms never overlap and stay inside their storey', async () => {
  await fc.assert(
    fc.property(anySeed, (seed) => {
      const { rooms, storeys } = planLayout(seed);
      for (const kind of ROOMS) {
        const { x, y, width } = rooms[kind];
        const storey = storeys.find((_, level) => Math.abs(rooms[kind].y - level * rooms.agents.y) < 1e-9)!;
        expect(x).toBeGreaterThanOrEqual(storey.x - 1e-9);
        expect(x + width).toBeLessThanOrEqual(storey.x + storey.width + 1e-9);
        for (const other of ROOMS) {
          if (other === kind || rooms[other].y !== y) continue;
          const apart = rooms[other].x >= x + width - 1e-9 || rooms[other].x + rooms[other].width <= x + 1e-9;
          expect(apart).toBe(true);
        }
      }
    }),
  );
}); // prettier-ignore

test('each outcome leaves its own kind of mark', () => {
  expect(kinds(decide(['caught', 'shipped-clean', 'shipped-bug', 'blocked']))).toEqual([
    'jar',
    'growth',
    'damage',
    'paper',
  ]);
});

test('the last decision can always be pointed at while its kind has room', async () => {
  await fc.assert(
    fc.property(fc.array(anyOutcome, { minLength: 1, maxLength: 600 }), (outcomes) => {
      const decisions = decide(outcomes);
      const last = decisions.at(-1)!;
      const { marks, clean } = planHistory(decisions);
      const mark = marks.find(({ id }) => id === last.id);
      if (last.outcome === 'shipped-clean' && clean > GROWTH.length) expect(mark).toBeUndefined();
      else expect(mark).toMatchObject({ kind: expect.not.stringMatching('repair') });
    }),
  );
});

test('a history of any length leaves a bounded number of marks, each in its own place', async () => {
  const most = CASE_SIZE + GROWTH.length + DAMAGE.length + PAPER_SIZE;
  await fc.assert(
    fc.property(fc.array(anyOutcome, { maxLength: 1200 }), (outcomes) => {
      const { marks } = planHistory(decide(outcomes));
      expect(marks.length).toBeLessThanOrEqual(most);
      const places = marks.map(
        ({ kind, slot }) => `${kind === 'repair' ? 'damage' : kind} ${slot}`,
      );
      expect(new Set(places).size).toBe(marks.length);
    }),
  );
});

test('a full display case is packed away when the next bug arrives', () => {
  expect(planHistory(repeat('caught', CASE_SIZE))).toMatchObject({ cases: 0 });
  const next = planHistory(repeat('caught', CASE_SIZE + 1));
  expect(next.cases).toBe(1);
  expect(next.marks).toHaveLength(1);
});

test('damage becomes a repair once it is old news', () => {
  expect(kinds(repeat('shipped-bug', 5))).toEqual(['repair', 'repair', 'damage', 'damage', 'damage']);
  const later = [...repeat('shipped-bug', 1), ...repeat('caught', 20).map((d) => ({ ...d, id: `x${d.id}` }))];
  expect(kinds(later)).toContain('repair');
  expect(kinds(later)).not.toContain('damage');
}); // prettier-ignore

test.each<[string, Outcome[]]>([
  ['perfect', ['caught', 'caught', 'shipped-clean']],
  ['only catching', ['caught']],
  ['only shipping', ['shipped-clean']],
  ['careless', ['shipped-bug', 'shipped-clean', 'blocked']],
])('a %s player sees something new after every one of 60 shifts', (_, cycle) => {
  const decisions = decide(Array.from({ length: 480 }, (_, index) => cycle[index % cycle.length]!));
  const layout = planLayout(7);
  const picture = (shift: number) => {
    const so = { seed: 7, health: 0.8, decisions: decisions.slice(0, shift * 8) };
    const { marks, caught, clean, incidents, blocked, blocks } = planHistory(so.decisions);
    const improvements = Math.min(blocks, layout.purchases.length * 4);
    return JSON.stringify([
      marks.map(({ kind, slot }) => [kind, slot]),
      [caught, clean, incidents, blocked, improvements],
      Math.round(planLook(so, layout).city * 300),
    ]);
  };
  const pictures = Array.from({ length: 61 }, (_, shift) => picture(shift));
  expect(new Set(pictures).size).toBe(61);
});

test('the city takes at least 50 shifts of perfect play to buy and finish', async () => {
  await fc.assert(
    fc.property(anySeed, (seed) => {
      const steps = planLayout(seed).purchases.length * 4;
      expect((steps * 10) / 8).toBeGreaterThanOrEqual(50);
    }),
  );
});

test('failing health darkens rooms one by one, but never the office', () => {
  const layout = planLayout(3);
  const dark = (health: number) =>
    ROOMS.filter((kind) => planLook({ seed: 3, health, decisions: [] }, layout).alarm[kind] > 0);
  expect(dark(0.6)).toEqual([]);
  expect(dark(0.3).length).toBeGreaterThan(0);
  expect(dark(0.05).length).toBe(5);
  expect(dark(0)).not.toContain('office');
});

test('only a finished shift brings dawn or closing time', () => {
  const layout = planLayout(3);
  const look = (health: number, ended: boolean) => planLook({ seed: 3, health, decisions: [], ended }, layout);
  expect(look(0.5, true)).toMatchObject({ dawn: 1, eyes: 1 });
  expect(look(0, true)).toMatchObject({ dawn: 0, eyes: 0, sign: 0 });
  expect(look(0, false)).toMatchObject({ dawn: 0, eyes: 1 });
}); // prettier-ignore
