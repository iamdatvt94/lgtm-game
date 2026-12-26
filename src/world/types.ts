/** What the world is told. It never sees the pull request on the desk, so it cannot give it away. */
export type Outcome = 'caught' | 'shipped-clean' | 'shipped-bug' | 'blocked';

export interface WorldDecision {
  id: string;
  outcome: Outcome;
}

export interface WorldState {
  seed: number;
  /** What the player calls the company. Without it, the seed gives the name. */
  name?: string;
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
  /** The first picture has been drawn. Until then the canvas is transparent. */
  onDrawn?: () => void;
  /** The GPU context is gone, or a picture could not be drawn. The world has stopped; dispose of it and show something else. */
  onLost: () => void;
}

/**
 * Keep one canvas and create every world on it, one after another: `dispose` frees what the world
 * drew with, but the canvas keeps its WebGL context, and a browser allows only a few of those.
 */
export interface World {
  /** Plays what just happened and keeps the result. A new event replaces the one still playing. */
  apply(event: WorldEvent): void;
  /** Jumps to a picture. Does nothing if the world already shows it, or is on its way there. */
  setState(state: WorldState): void;
  /**
   * Call after the canvas changes size, after `devicePixelRatio` changes, and when a canvas that was
   * hidden with `display: none` is shown.
   */
  resize(): void;
  dispose(): void;
}
