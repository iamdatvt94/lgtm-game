import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { World, WorldDecision, WorldState } from '../../world';
import { ACT, createDirector, HOLD, type Scene } from './director';

// Code in src/ui may load the world only with import(), so that it stays out of the first screen.
const { after, same } = await import('../../world/state');

const decide = (...outcomes: WorldDecision['outcome'][]): WorldDecision[] =>
  outcomes.map((outcome, index) => ({ id: `1/${index}`, outcome }));
const at = (scene: Partial<Scene>, state: Partial<WorldState> = {}): Scene => ({
  screen: 'review',
  request: 0,
  misses: 0,
  ...scene,
  state: { seed: 1, name: 'HEXERY', health: 0.6, decisions: [], ended: false, ...state },
});

/** Keeps the facts as the real world does, and writes down what it is told. */
function stage(first: Scene, still = false) {
  const onFail = vi.fn();
  const told: string[] = [];
  let state = first.state;
  const world: World = {
    apply(event) {
      told.push(event.type === 'decision' ? `decision ${event.decision.id}` : event.type);
      state = after(state, event);
    },
    setState(next) {
      if (!same(state, next)) told.push('jump');
      state = next;
    },
    resize: () => told.push('resize'),
    dispose() {},
  };
  const heights: Record<string, number> = { intro: 300, review: 96, outage: 240, end: 220 };
  const canvas = {
    className: '',
    clientWidth: 1000,
    get clientHeight(): number {
      return heights[canvas.className.slice(3)] ?? 130;
    },
  };
  const director = createDirector(world, canvas as unknown as HTMLCanvasElement, first, {
    still,
    onFail,
  });
  told.length = 0;
  return { told, director, world, onFail, state: () => state };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('devicePixelRatio', 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test.each([
  ['caught', 'proof'],
  ['shipped-clean', 'receipt'],
  ['blocked', 'receipt'],
  ['shipped-bug', 'outage'],
] as const)('%s: nothing changes before the hold ends, then height and event come together', (outcome, screen) => {
  const { told, director } = stage(at({}));
  // The screen changes first, and the log is saved a moment later.
  director.show(at({ screen }));
  director.show(at({ screen }, { decisions: decide(outcome), health: 0.5 }));
  vi.advanceTimersByTime(HOLD - 1);
  expect(told).toEqual([]);
  vi.advanceTimersByTime(1);
  expect(told).toEqual(['resize', 'decision 1/0']);
}); // prettier-ignore

test('a decision that was not saved is never told', () => {
  const { told, director } = stage(at({}));
  director.show(at({ screen: 'outage' }));
  vi.advanceTimersByTime(HOLD + ACT);
  expect(told).toEqual(['resize']);
});

test('the next review waits for the decision to play out, even after a quick press', () => {
  const { told, director } = stage(at({}));
  const decided = { decisions: decide('caught') };
  director.show(at({ screen: 'proof' }, decided));
  vi.advanceTimersByTime(HOLD - 10);
  director.show(at({ request: 1 }, decided));
  vi.advanceTimersByTime(10);
  expect(told).toEqual(['decision 1/0']);
  vi.advanceTimersByTime(ACT - 1);
  expect(told).toEqual(['decision 1/0']);
  vi.advanceTimersByTime(1);
  expect(told).toEqual(['decision 1/0', 'review-started']);
});

test('a miss is told once, and never on top of a decision', () => {
  const { told, director } = stage(at({}));
  director.show(at({ misses: 1 }));
  director.show(at({ misses: 1 }));
  expect(told).toEqual(['miss']);
});

test('the robots look up at a run, but not while a decision plays', () => {
  const { told, director } = stage(at({}));
  director.probe();
  expect(told).toEqual(['probing']);
  const decided = { decisions: decide('caught') };
  director.show(at({ screen: 'proof' }, decided));
  director.probe();
  vi.advanceTimersByTime(HOLD);
  director.show(at({ request: 1 }, decided));
  director.probe();
  expect(told.slice(1)).toEqual(['resize', 'decision 1/0', 'resize']);
  vi.advanceTimersByTime(ACT);
  director.probe();
  expect(told.slice(4)).toEqual(['review-started', 'probing']);
});

test.each([
  ['survived', 0.6],
  ['bankrupt', 0],
])('the end of a shift that %s follows its last decision', (_, health) => {
  const { told, director, state } = stage(at({}));
  const last = { decisions: decide('blocked'), health };
  director.show(at({ screen: 'receipt' }, last));
  vi.advanceTimersByTime(HOLD);
  const end = at({ screen: 'end' }, { ...last, ended: true });
  director.show(end);
  expect(told).toEqual(['resize', 'decision 1/0', 'resize']);
  vi.advanceTimersByTime(ACT);
  expect(told.slice(3)).toEqual(['shift-ended']);
  expect(same(state(), end.state)).toBe(true);
});

test('what another tab did meanwhile is shown without a play', () => {
  const { told, director } = stage(at({}));
  director.show(at({ request: 2 }, { decisions: decide('caught', 'blocked') }));
  expect(told).toEqual(['jump', 'review-started']);
});

test('a new name is a jump, and nothing is told after stop', () => {
  const { told, director } = stage(at({ screen: 'intro' }));
  director.show(at({ screen: 'intro' }, { name: 'ACME' }));
  expect(told).toEqual(['jump']);
  director.show(at({ screen: 'proof' }, { name: 'ACME', decisions: decide('caught') }));
  director.stop();
  vi.advanceTimersByTime(HOLD + ACT);
  expect(told).toEqual(['jump']);
});

test('with reduced motion nothing waits', () => {
  const { told, director } = stage(at({}), true);
  const decided = { decisions: decide('caught') };
  director.show(at({ screen: 'proof' }, decided));
  expect(told).toEqual(['resize', 'decision 1/0']);
  director.show(at({ request: 1 }, decided));
  expect(told.slice(2)).toEqual(['resize', 'review-started']);
});

test('a miss made while the last decision still plays is told afterwards', () => {
  const { told, director } = stage(at({}));
  const decided = { decisions: decide('caught') };
  director.show(at({ screen: 'proof' }, decided));
  vi.advanceTimersByTime(HOLD);
  director.show(at({ request: 1 }, decided));
  director.show(at({ request: 1, misses: 1 }, decided));
  told.length = 0;
  vi.advanceTimersByTime(ACT);
  expect(told).toEqual(['miss']);
});

test('stop also forgets what waits for a decision to play out', () => {
  const { told, director } = stage(at({}));
  const decided = { decisions: decide('caught') };
  director.show(at({ screen: 'proof' }, decided));
  vi.advanceTimersByTime(HOLD);
  director.show(at({ request: 1 }, decided));
  told.length = 0;
  director.stop();
  vi.advanceTimersByTime(ACT * 2);
  expect(told).toEqual([]);
});

test('a new shift changes the health before its first review is told', () => {
  const { told, director } = stage(at({ screen: 'intro' }, { health: 0.1 }));
  director.show(at({}, { health: 0.6 }));
  expect(told).toEqual(['resize', 'jump', 'review-started']);
});

test.each(['apply', 'setState', 'resize'] as const)(
  'a world whose %s throws is reported',
  (call) => {
    const { director, world, onFail } = stage(at({}));
    world[call] = () => {
      throw new Error('broken');
    };
    // The first call comes from the page, and the later one from a timer.
    director.show(at({ request: 1, misses: 1 }, { health: 0.1 }));
    director.show(at({ screen: 'proof', request: 1 }, { decisions: decide('caught') }));
    vi.advanceTimersByTime(HOLD);
    expect(onFail).toHaveBeenCalled();
  },
);
