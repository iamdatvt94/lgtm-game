import type { World, WorldState } from '../../world';
import type { Screen } from './facts';

/** What the page shows, and what the log says, at one moment. */
export interface Scene {
  screen: Screen;
  state: WorldState;
  /** Place of the request in the queue, and misses on it so far. */
  request: number;
  misses: number;
}

/**
 * The page holds a decision back until its stamp or the lanes have told it, so there is no wait for
 * that here. The screen can change a moment before the log is read again, and this bridges that.
 */
export const HOLD = 40;
/** Longer than any act of the world. */
export const ACT = 2900;

const isDecided = (screen: Screen) =>
  screen === 'proof' || screen === 'receipt' || screen === 'outage';

/**
 * Tells the world what happened, and when. The rules it keeps:
 *
 * - The canvas changes height together with the decision that explains it, after the hold. The world
 *   chooses the floor of a low strip when the height changes, so it must know the decision by then.
 * - An event replaces the one before it, so nothing follows a decision until that has played out, or
 *   until its screen is gone: an outage beside the next request would look like the fault of that one.
 * - With reduced motion nothing plays, so there is nothing to wait for.
 * - If the world throws, `onFail` hears about it and the page does not.
 * - Whatever cannot be told as an event, such as decisions from another tab, is shown at once.
 */
export function createDirector(
  world: World,
  canvas: HTMLCanvasElement,
  first: Scene,
  { still, onFail }: { still: boolean; onFail(error: unknown): void },
) {
  let shown = first;
  let next = first;
  let hold = 0;
  let queue = 0;
  let free = 0;
  let size = '';

  const guarded = (tell: () => void) => () => {
    try {
      tell();
    } catch (error) {
      onFail(error);
    }
  };

  /** Changing the size clears the canvas, so it happens only when there is something to change. */
  const fit = guarded(() => {
    const now = `${canvas.clientWidth} ${canvas.clientHeight} ${devicePixelRatio}`;
    if (now === size) return;
    size = now;
    world.resize();
  });

  const play = guarded(() => {
    hold = 0;
    clearTimeout(queue);
    const before = shown;
    const { screen, state, request, misses } = next;
    canvas.className = `at-${screen}`;
    fit();

    if (isNextDecision(before.state, state)) {
      const decision = state.decisions.at(-1)!;
      world.apply({ type: 'decision', decision, health: state.health });
      free = performance.now() + (still ? 0 : ACT);
      shown = { ...before, state: { ...state, ended: false } };
    }
    if (!isDecided(screen)) free = 0;
    const wait = free - performance.now();
    if (wait > 0) {
      queue = window.setTimeout(play, wait);
      return;
    }
    if (state.ended && !shown.state.ended && isSamePast(shown.state, state)) {
      world.apply({ type: 'shift-ended', survived: state.health > 0 });
      free = performance.now() + (still ? 0 : ACT);
    }
    // Does nothing after an event that already said the same.
    world.setState(state);
    if (screen === 'review') {
      const isNew = shown.screen !== 'review' || shown.request !== request;
      // A quick miss, made while the last decision still played, is told now.
      if (misses > (isNew ? 0 : shown.misses)) world.apply({ type: 'miss' });
      else if (isNew) world.apply({ type: 'review-started' });
    }
    shown = next;
  });

  canvas.className = `at-${first.screen}`;
  fit();

  return {
    fit,
    show(scene: Scene) {
      const decided = isDecided(scene.screen) && !isDecided(next.screen);
      next = scene;
      if (hold !== 0) return;
      if (decided && !still) hold = window.setTimeout(play, HOLD);
      else play();
    },
    /** The robots look up when both versions run. It never replaces a decision that still plays. */
    probe: guarded(() => {
      if (hold === 0 && performance.now() >= free) world.apply({ type: 'probing' });
    }),
    stop() {
      clearTimeout(hold);
      clearTimeout(queue);
    },
  };
}

const isSamePast = (a: WorldState, b: WorldState) =>
  a.seed === b.seed &&
  a.name === b.name &&
  a.decisions.every(({ id }, index) => id === b.decisions[index]?.id);

/** Whether `b` is `a` and one decision more. */
const isNextDecision = (a: WorldState, b: WorldState) =>
  b.decisions.length === a.decisions.length + 1 && isSamePast(a, b);
