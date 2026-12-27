/** The movement starts from a picture of the page, and a busy graphics card can take seconds for it. */
const PATIENCE_MS = 300;

export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Changes the screen, and lets the lanes of the bench become those of the proof where the browser can.
 * `after` runs when the change is on the page.
 */
export function smoothly(change: () => void, after: () => void): void {
  let timer = 0;
  const update = async () => {
    clearTimeout(timer);
    change();
    // Preact draws all changes in one microtask, which is in the queue before this one.
    await Promise.resolve();
    after();
  };
  if (isStill() || !('startViewTransition' in document)) {
    setTimeout(update);
    return;
  }
  // The browser may leave the movement out, for example in a hidden tab. The change still happens.
  const transition = document.startViewTransition(update);
  transition.ready.catch(() => {});
  // The result matters more than the movement. Without it the browser makes the change at once.
  timer = window.setTimeout(() => transition.skipTransition(), PATIENCE_MS);
}
