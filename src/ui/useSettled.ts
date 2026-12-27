import { useEffect, useRef, useState } from 'preact/hooks';

const SETTLE_MS = 500;

/** The time now, on the clock of input events. */
const eventTime = () => new Event('settle').timeStamp;

/**
 * `settled` is false for a moment after `screen` changes. Buttons ignore input until then, so the
 * second half of a double click cannot press whatever appeared under the pointer.
 *
 * On a busy computer an input can arrive long after it was made. So a button asks `counts`, which
 * also refuses an input that was made before the moment was over.
 */
export function useSettled(screen: string | number) {
  const [ready, setReady] = useState<string | number>();
  const shownAt = useRef(Infinity);
  useEffect(() => {
    shownAt.current = eventTime();
    const timer = setTimeout(() => setReady(screen), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [screen]);
  const settled = ready === screen;
  return {
    settled,
    counts: (event: Event) => settled && event.timeStamp - shownAt.current >= SETTLE_MS,
  };
}
