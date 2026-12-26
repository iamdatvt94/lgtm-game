import { createStage } from './stage';
import { createTicker } from './ticker';
import type { World, WorldOptions } from './types';

export type { Outcome, World, WorldDecision, WorldEvent, WorldOptions, WorldState } from './types';

/**
 * Throws if the browser cannot give the canvas a WebGL 2 context. The first picture appears once the
 * shaders are compiled; the world may be used, or disposed of, before that.
 */
export function createWorld(
  canvas: HTMLCanvasElement,
  { state, reducedMotion, onDrawn, onLost }: WorldOptions,
): World {
  canvas.setAttribute('aria-hidden', 'true');
  const stage = createStage(canvas, state, reducedMotion);
  const ticker = begin();

  function begin() {
    try {
      return createTicker(canvas, stage.prepare(), (now) => {
        try {
          const busy = stage.draw(now);
          onDrawn?.();
          onDrawn = undefined;
          if (busy) return 'busy';
          return reducedMotion ? 'still' : 'idle';
        } catch (error) {
          console.error(error);
          lost();
          return 'still';
        }
      });
    } catch (error) {
      stage.dispose();
      throw error;
    }
  }

  const lost = () => {
    ticker.stop();
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost, { once: true });

  return {
    apply(event) {
      stage.apply(event, ticker.now());
      ticker.wake();
    },
    setState(next) {
      if (stage.setState(next)) ticker.wake();
    },
    resize() {
      stage.resize();
      ticker.wake();
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost);
      ticker.stop();
      stage.dispose();
    },
  };
}
