import { useLayoutEffect, useRef } from 'preact/hooks';

/** Moves focus to the heading of a new screen, so keyboard and screen reader users start there. */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => ref.current?.focus(), []);
  return ref;
}
