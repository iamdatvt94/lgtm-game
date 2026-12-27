import { useEffect, useRef, useState } from 'preact/hooks';
import type { DecisionLog } from '../../game/log';
import { currentIndex, type GameState } from '../../game/shift';
import { useTexts } from '../language';
import { createDirector, type Scene } from './director';
import { describe } from './describe';
import { companyFacts, type Screen } from './facts';
import { StillCompany } from './StillCompany';

export interface CompanyProps {
  screen: Screen;
  name: string;
  log: DecisionLog;
  /** What is played now. It may be practice. */
  shift: GameState;
  /** Practice leaves no trace, so the company stays as the daily shift left it. */
  daily: GameState;
  /** How often the player ran both versions. */
  probes: number;
}

/** What Three.js asks for. The first request for a context decides, and this one comes first. */
const CONTEXT: WebGLContextAttributes = { antialias: true, alpha: true, stencil: false };
const STILL = '(prefers-reduced-motion: reduce)';
const QUIET = 150;

/**
 * The 3D company, or a cut-out of it. The page is complete with the cut-out: the 3D code comes when
 * the browser has nothing better to do, and may fail to come, fail to start, or stop at any time.
 */
export function Company({ screen, name, log, shift, daily, probes }: CompanyProps) {
  const state = companyFacts(log, name, daily);
  const [request, misses] =
    shift.status === 'intro' ? [0, 0] : [currentIndex(shift), shift.tried.length];
  const canvas = useRef<HTMLCanvasElement>(null);
  const director = useRef<ReturnType<typeof createDirector>>(null);
  const latest = useRef<Scene>({ screen, state, request, misses });
  const [drawn, setDrawn] = useState(false);
  const [still, setStill] = useState(() => matchMedia(STILL).matches);

  useEffect(() => {
    const query = matchMedia(STILL);
    const change = () => setStill(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    latest.current = { screen, state, request, misses };
    director.current?.show(latest.current);
  });

  useEffect(() => {
    if (probes > 0) director.current?.probe();
  }, [probes]);

  useEffect(() => {
    const element = canvas.current!;
    let stop = () => {};
    let stopped = false;

    const start = async () => {
      try {
        // Without WebGL there is no reason to download the 3D code.
        if (stopped || (element.getContext('webgl2', CONTEXT)?.isContextLost() ?? true)) return;
        const { createWorld } = await import('../../world');
        if (stopped) return;
        element.className = `at-${latest.current.screen}`;
        const world = createWorld(element, {
          state: latest.current.state,
          reducedMotion: still,
          onDrawn: () => setDrawn(true),
          onLost: () => stop(),
        });
        let ended = false;
        // Ready before the director starts, because starting can fail too.
        stop = () => {
          stop = () => {};
          ended = true;
          director.current?.stop();
          director.current = null;
          setDrawn(false);
          try {
            world.dispose();
          } catch {
            // Nothing uses it any more.
          }
        };
        const directing = createDirector(world, element, latest.current, {
          still,
          onFail(error) {
            // For developers and the browser tests. The player just sees the cut-out again.
            console.error(error);
            stop();
          },
        });
        if (ended) return;
        director.current = directing;

        let timer = 0;
        const settle = () => {
          clearTimeout(timer);
          timer = window.setTimeout(directing.fit, QUIET);
        };
        const observer = new ResizeObserver(settle);
        observer.observe(element);
        // The pixel ratio can change without the size.
        addEventListener('resize', settle);
        const leave = stop;
        stop = () => {
          clearTimeout(timer);
          observer.disconnect();
          removeEventListener('resize', settle);
          leave();
        };
      } catch {
        // The cut-out is already there, and the game does not need more.
      }
    };

    // Safari has no requestIdleCallback.
    const cancel =
      'requestIdleCallback' in window
        ? cancelIdleCallback.bind(window, requestIdleCallback(start, { timeout: 2000 }))
        : clearTimeout.bind(window, setTimeout(start, 200));
    return () => {
      stopped = true;
      cancel();
      stop();
    };
  }, [still]);

  const { label, list } = describe(useTexts().company, state, screen, shift === daily);
  return (
    <>
      <div role="img" aria-label={label} className={drawn ? 'drawn' : undefined}>
        <StillCompany name={name} health={state.health} ended={state.ended} />
        <canvas ref={canvas} />
      </div>
      <ul className="sr">
        {list.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
    </>
  );
}
