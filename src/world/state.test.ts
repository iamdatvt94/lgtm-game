import { expect, test } from 'vitest';
import { after, clean, same } from './state';
import type { WorldState } from './types';

const start: WorldState = { seed: 4, health: 0.6, decisions: [{ id: '0/a', outcome: 'caught' }] };
const decision = { id: '0/b', outcome: 'shipped-bug' } as const;

test('a decision event leaves the state the game will report next', () => {
  const next = after(start, { type: 'decision', decision, health: 0.4 });
  expect(same(next, { seed: 4, health: 0.4, decisions: [...start.decisions, decision] })).toBe(true);
  expect(start.decisions).toHaveLength(1);
}); // prettier-ignore

test('the end of a shift is part of the state, so a reload shows the same picture', () => {
  expect(after(start, { type: 'shift-ended', survived: true })).toEqual({ ...start, ended: true });
  expect(after(start, { type: 'shift-ended', survived: false })).toMatchObject({ health: 0, ended: true });
}); // prettier-ignore

test.each(['review-started', 'probing', 'miss'] as const)('%s changes nothing', (type) => {
  expect(after(start, { type })).toBe(start);
});

test('states that differ anywhere are not the same', () => {
  expect(same(start, { ...start, ended: false })).toBe(true);
  expect(same(start, { ...start, seed: 5 })).toBe(false);
  expect(same(start, { ...start, name: 'ACME' })).toBe(false);
  expect(same(start, { ...start, health: 0.5 })).toBe(false);
  expect(same(start, { ...start, ended: true })).toBe(false);
  expect(same(start, { ...start, decisions: [] })).toBe(false);
  expect(same(start, { ...start, decisions: [{ id: '0/a', outcome: 'blocked' }] })).toBe(false);
});

test.each([
  [Number.NaN, 0],
  [-0.2, 0],
  [1.4, 1],
  [Number.POSITIVE_INFINITY, 1],
  [0.6, 0.6],
])('health %d is kept as %d, however it arrives', (health, kept) => {
  expect(clean({ ...start, health }).health).toBe(kept);
  expect(after(start, { type: 'decision', decision, health }).health).toBe(kept);
  expect(same(clean({ ...start, health }), clean({ ...start, health }))).toBe(true);
});

test.each([Number.NaN, Number.POSITIVE_INFINITY])('seed %d is kept as 0', (seed) => {
  expect(clean({ ...start, seed }).seed).toBe(0);
});
