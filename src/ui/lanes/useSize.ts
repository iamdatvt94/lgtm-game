import type { RefObject } from 'preact';
import { useLayoutEffect, useState } from 'preact/hooks';

/** Below this, a drawing shrinks as a whole instead of losing its columns. */
const MIN_WIDTH = 240;

const matches = (query: string) => matchMedia(query).matches;

/**
 * The width to draw in, in pixels at 16px text, so that a drawing grows with the reader's text size.
 * 0 until it is known, which is before the first paint.
 */
export function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, phone: false, docked: false, short: false });
  useLayoutEffect(() => {
    const element = ref.current!;
    const measure = () => {
      const text = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
      const width = element.clientWidth && Math.max(MIN_WIDTH, element.clientWidth / text);
      const phone = matches('(max-width: 699.98px)');
      const docked = matches('(max-width: 1099.98px)');
      const short = !docked && matches('(max-height: 760px)');
      setSize((old) =>
        old.width === width && old.phone === phone && old.docked === docked && old.short === short
          ? old
          : { width, phone, docked, short },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      removeEventListener('resize', measure);
    };
  }, [ref]);
  return size;
}
