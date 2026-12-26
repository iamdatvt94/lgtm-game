import type { WorldEvent, WorldState } from './types';

/** 0 for anything that is not a number, so equal facts stay equal. */
const share = (value: number) => (value > 0 ? Math.min(1, value) : 0);

/** The facts as the world keeps them. Everything after this may trust the numbers. */
export function clean(state: WorldState): WorldState {
  const seed = Number.isFinite(state.seed) ? state.seed : 0;
  return { ...state, seed, health: share(state.health) };
}

/** The facts after an event. The caller's next `setState` should say the same. */
export function after(state: WorldState, event: WorldEvent): WorldState {
  if (event.type === 'decision') {
    const decisions = [...state.decisions, event.decision];
    return { ...state, health: share(event.health), decisions, ended: false };
  }
  if (event.type === 'shift-ended') {
    return { ...state, health: event.survived ? state.health : 0, ended: true };
  }
  return state;
}

export function same(a: WorldState, b: WorldState): boolean {
  return (
    a.seed === b.seed &&
    a.name === b.name &&
    a.health === b.health &&
    (a.ended ?? false) === (b.ended ?? false) &&
    a.decisions.length === b.decisions.length &&
    a.decisions.every(({ id, outcome }, index) => {
      const other = b.decisions[index]!;
      return id === other.id && outcome === other.outcome;
    })
  );
}
