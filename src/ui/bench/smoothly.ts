export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Changes the screen, and lets the lanes of the bench become those of the proof where the browser can.
 * `after` runs when the change is on the page.
 */
export function smoothly(change: () => void, after: () => void): void {
  const update = async () => {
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
  document.startViewTransition(update).ready.catch(() => {});
}
