const IDLE_FRAME = 1000 / 12;

/** `busy` wants the next frame, `idle` the next slow one, `still` none until woken. */
export type Pace = 'busy' | 'idle' | 'still';

/** Draws only what can be seen: nothing in a hidden tab or scrolled out of view. */
export function createTicker(canvas: HTMLCanvasElement, draw: (seconds: number) => Pace) {
  const started = performance.now();
  const now = () => (performance.now() - started) / 1000;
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
    if (onScreen && !document.hidden) request = requestAnimationFrame(frame);
  };

  const observer = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1)!.isIntersecting;
    wake();
  });
  observer.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  wake();

  return {
    now,
    wake,
    stop(): void {
      onScreen = false;
      rest();
      observer.disconnect();
      document.removeEventListener('visibilitychange', wake);
    },
  };
}
