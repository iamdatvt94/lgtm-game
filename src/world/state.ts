import type { WorldEvent, WorldState } from './types';

/** The facts after an event. The caller's next `setState` should say the same. */
export function after(state: WorldState, event: WorldEvent): WorldState {
  if (event.type === 'decision') {
    const decisions = [...state.decisions, event.decision];
    return { ...state, health: event.health, decisions, ended: false };
  }
  if (event.type === 'shift-ended') {
    return { ...state, health: event.survived ? state.health : 0, ended: true };
  }
  return state;
}

export function same(a: WorldState, b: WorldState): boolean {
  return (
    a.seed === b.seed &&
    a.health === b.health &&
    (a.ended ?? false) === (b.ended ?? false) &&
    a.decisions.length === b.decisions.length &&
    a.decisions.every(({ id, outcome }, index) => {
      const other = b.decisions[index]!;
      return id === other.id && outcome === other.outcome;
    })
  );
}
