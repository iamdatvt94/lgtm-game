import type { RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { SPLIT, type Timing } from './layout';
import { onSkip } from './skip';

export interface PrintingEvents {
  /** Another item has printed in both lanes. At most once per frame. `count` items show now. */
  onPrint?: (count: number) => void;
  /** The difference is found and the lanes part. Once for each different result, even if skipped. */
  onSplit?: () => void;
  /** The final state is on screen. Always comes last, once for each result with `play`. */
  onEnd?: () => void;
}

const FRAME = 16;

/**
 * Plays a finished picture from its start. The page always holds the final state, and animations
 * only hide or move parts of it for a moment, so skipping is removing them and nothing can be lost.
 *
 * - `data-show`: the part is hidden until this time
 * - `data-hide`: the part, which the final state hides, shows until this time
 * - `data-from`: the part starts with this transform, and moves to its place when the lanes part
 */
export function usePrinting(
  ref: RefObject<HTMLElement | null>,
  run: { of: object; timing: Timing; splits: boolean } | null,
  /** Changes when the picture is laid out again. */
  layout: unknown,
  events: PrintingEvents,
  skipIn?: RefObject<HTMLElement | null>,
): boolean {
  const latest = useRef(events);
  const started = useRef(0);
  const [finished, setFinished] = useState<object | null>(null);
  const of = run?.of ?? null;
  const printing = of !== null && finished !== of;

  useLayoutEffect(() => {
    latest.current = events;
  });

  useLayoutEffect(() => {
    if (!run || !printing) return;
    const { timing, splits } = run;
    const start = performance.now();
    started.current = start;
    let printed = 0;
    let parted = false;
    let timer = 0;

    const part = () => {
      if (splits && !parted) latest.current.onSplit?.();
      parted = true;
    };
    const finish = () => {
      clearTimeout(timer);
      stopListening();
      setFinished(run.of);
      // Not in the event that skipped, or its Enter could start the next run.
      timer = setTimeout(() => {
        part();
        latest.current.onEnd?.();
      }) as unknown as number;
    };
    const tick = () => {
      const time = performance.now() - start;
      const count = timing.printed(time);
      if (count > printed) latest.current.onPrint?.((printed = count));
      if (time >= timing.split) part();
      if (time >= timing.end) return finish();
      timer = setTimeout(tick, FRAME) as unknown as number;
    };

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    reduced.addEventListener('change', finish);
    const stopSkip = onSkip(finish, skipIn);
    const stopListening = () => {
      reduced.removeEventListener('change', finish);
      stopSkip();
    };
    if (reduced.matches) finish();
    else tick();
    return () => {
      clearTimeout(timer);
      stopListening();
    };
    // A run belongs to one result. Its times depend on nothing else.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [of]);

  useLayoutEffect(() => {
    if (!run || !printing) return;
    const animations: Animation[] = [];
    for (const element of ref.current!.querySelectorAll('[data-show], [data-hide], [data-from]')) {
      const show = element.getAttribute('data-show');
      const hide = element.getAttribute('data-hide');
      const from = element.getAttribute('data-from');
      if (show) animations.push(element.animate({ opacity: [0, 0] }, Number(show)));
      if (hide) animations.push(element.animate({ opacity: [1, 1] }, Number(hide)));
      if (from) {
        animations.push(
          element.animate(
            { transform: [from, 'none'] },
            {
              delay: run.timing.split,
              duration: SPLIT,
              easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
              fill: 'backwards',
            },
          ),
        );
      }
    }
    // After a change of size, go on from the same moment.
    const time = performance.now() - started.current;
    for (const animation of animations) animation.currentTime = time;
    return () => {
      for (const animation of animations) animation.cancel();
    };
  }, [of, printing, layout]);

  return printing;
}
