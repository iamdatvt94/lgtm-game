const IDLE_FRAME = 1000 / 12;
/** A browser that needs this many milliseconds to come back after an idle frame is struggling. */
const SLOW = 50;
const MOST_SLOW = 5;

/** `busy` wants the next frame, `idle` the next slow one, `still` none until woken. */
export type Pace = 'busy' | 'idle' | 'still';

/**
 * Draws only what can be seen: nothing in a hidden tab or scrolled out of view. The clock stands at
 * 0 until `ready` settles, so an event that comes earlier is still played from its beginning.
 * Idling is a luxury: where several idle frames in a row are slow, it stops for good.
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
  let slow = 0;
  let drawn = 0;

  const rest = () => {
    cancelAnimationFrame(request);
    clearTimeout(timer);
  };
  const frame = () => {
    drawn = performance.now();
    const pace = draw(now());
    if (pace === 'busy') wake();
    else if (pace === 'idle' && slow < MOST_SLOW) request = requestAnimationFrame(measure);
  };
  /** Draws nothing: it only sees how long the browser took over the idle frame before it. */
  const measure = () => {
    const took = performance.now() - drawn;
    slow = took > SLOW ? slow + 1 : 0;
    if (slow < MOST_SLOW) timer = window.setTimeout(wake, IDLE_FRAME - took);
  };
  const wake = () => {
    rest();
    const waiting = stopped || started === null;
    if (!waiting && onScreen && !document.hidden) request = requestAnimationFrame(frame);
  };

  const observer = new IntersectionObserver((entries) => {
    const visible = entries.at(-1)!.isIntersecting;
    // The first report comes even if nothing changed, and may come after the first picture.
    if (visible === onScreen) return;
    onScreen = visible;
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
