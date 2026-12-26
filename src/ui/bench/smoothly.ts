import { flushSync } from 'react-dom';

export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Changes the screen, and lets the bench become the slip with the result where the browser can. */
export function smoothly(change: () => void): void {
  if (isStill() || !('startViewTransition' in document)) {
    setTimeout(change);
    return;
  }
  const { ready } = document.startViewTransition(() => flushSync(change));
  // The browser may leave the movement out, for example in a hidden tab. The change still happens.
  ready.catch(() => {});
}
