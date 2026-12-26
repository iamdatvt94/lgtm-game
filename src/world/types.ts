/** What the world is told. It never sees the pull request on the desk, so it cannot give it away. */
export type Outcome = 'caught' | 'shipped-clean' | 'shipped-bug' | 'blocked';

export interface WorldDecision {
  id: string;
  outcome: Outcome;
}

export interface WorldState {
  seed: number;
  /** 0 is bankrupt, 1 is thriving. */
  health: number;
  /** Oldest first. */
  decisions: readonly WorldDecision[];
  /** The shift is over: dawn if any health is left, closing time if not. */
  ended?: boolean;
}

export type WorldEvent =
  | { type: 'review-started' }
  | { type: 'probing' }
  | { type: 'miss' }
  | { type: 'decision'; decision: WorldDecision; health: number }
  | { type: 'shift-ended'; survived: boolean };

export interface WorldOptions {
  state: WorldState;
  reducedMotion: boolean;
  /** The GPU context is gone. The world has stopped; dispose of it and show something else. */
  onLost: () => void;
}

export interface World {
  /** Plays what just happened and keeps the result. */
  apply(event: WorldEvent): void;
  /** Jumps to a picture. Does nothing if the world already shows it, or is on its way there. */
  setState(state: WorldState): void;
  /** Call after the canvas changes size. */
  resize(): void;
  dispose(): void;
}
