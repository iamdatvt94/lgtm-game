import { useEffect, useRef, useState } from 'react';
import type { DecisionLog } from '../../game/log';
import { currentIndex, type GameState } from '../../game/shift';
import { createDirector, type Scene } from './director';
import { describe } from './describe';
import { companyFacts, endingOf, type Screen } from './facts';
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
  const state = companyFacts(log, name, endingOf(daily));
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
        const directing = createDirector(world, element, latest.current);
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
        stop = () => {
          stop = () => {};
          clearTimeout(timer);
          observer.disconnect();
          removeEventListener('resize', settle);
          directing.stop();
          director.current = null;
          world.dispose();
          setDrawn(false);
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

  const { label, list } = describe(state, screen);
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
