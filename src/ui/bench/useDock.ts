import { useLayoutEffect, useState, type RefObject } from 'react';

/**
 * On small screens the bench is docked over the end of the page. This tells the page how much room to
 * leave (`--dock`), lifts the dock over the keyboard of an iPhone (`--keyboard`), and says whether
 * the keyboard of a phone is open.
 */
export function useDock(bench: RefObject<HTMLElement | null>): boolean {
  const [isTyping, setTyping] = useState(false);
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    const view = visualViewport;
    const measure = () => {
      const { dataset, offsetHeight } = bench.current!;
      style.setProperty('--dock', `${offsetHeight}px`);
      // With very large text a dock would hide the code. The screen, and not the window, because the
      // keyboard makes the window smaller.
      const isRoomy = screen.height > 30 * parseFloat(getComputedStyle(document.body).fontSize);
      dataset.dock = String(isRoomy);
    };
    const follow = () => {
      const hidden = innerHeight - view!.height - view!.offsetTop;
      style.setProperty('--keyboard', `${Math.max(0, hidden)}px`);
      setTyping(
        document.activeElement?.id === 'probe' &&
          view!.height < screen.height * 0.72 &&
          matchMedia('(pointer: coarse)').matches,
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(bench.current!);
    view?.addEventListener('resize', follow);
    view?.addEventListener('scroll', follow);
    return () => {
      observer.disconnect();
      view?.removeEventListener('resize', follow);
      view?.removeEventListener('scroll', follow);
      style.removeProperty('--dock');
      style.removeProperty('--keyboard');
    };
  }, [bench]);
  return isTyping;
}
