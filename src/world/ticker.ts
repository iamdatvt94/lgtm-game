const IDLE_FRAME = 1000 / 12;

/** `busy` wants the next frame, `idle` the next slow one, `still` none until woken. */
export type Pace = 'busy' | 'idle' | 'still';

/**
 * Draws only what can be seen: nothing in a hidden tab or scrolled out of view. The clock stands at
 * 0 until `ready` settles, so an event that comes earlier is still played from its beginning.
 */
export function createTicker(
  canvas: HTMLCanvasElement,
  ready: Promise<unknown>,
  draw: (seconds: number) => Pace,
) {
  let started: number | null = null;
  let stopped = false;
  const now = () => (started === null ? 0 : (performance.now() - started) / 1000);
  let request = 0;
  let timer = 0;
  let onScreen = true;

  const rest = () => {
    cancelAnimationFrame(request);
    clearTimeout(timer);
  };
  const frame = () => {
    const pace = draw(now());
    if (pace === 'busy') wake();
    else if (pace === 'idle') timer = window.setTimeout(wake, IDLE_FRAME);
  };
  const wake = () => {
    rest();
    const waiting = stopped || started === null;
    if (!waiting && onScreen && !document.hidden) request = requestAnimationFrame(frame);
  };

  const observer = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1)!.isIntersecting;
    wake();
  });
  observer.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  const start = () => {
    started = performance.now();
    wake();
  };
  void ready.then(start, start);

  return {
    now,
    wake,
    stop(): void {
      stopped = true;
      rest();
      observer.disconnect();
      document.removeEventListener('visibilitychange', wake);
    },
  };
}
