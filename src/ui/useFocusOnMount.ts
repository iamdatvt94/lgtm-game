import { useLayoutEffect, useRef } from 'preact/hooks';

/**
 * Moves focus to the heading of a new screen, so keyboard and screen reader users start there. The
 * page stays at the top, also when the file with the screen comes later than the screen itself.
 */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return ref;
}
