import { useEffect, useRef } from 'react';

/**
 * Says whether the click that is being handled is one whole press. A button can be down while the
 * window loses the focus, and the browser still sends its click when the player comes back.
 */
export function useWholePress(): () => boolean {
  const isLost = useRef(false);
  useEffect(() => {
    let isDown = false;
    const forget = () => (isLost.current = false);
    const listeners = {
      pointerdown: () => {
        isDown = true;
        forget();
      },
      // The click comes right after this, and only that click belongs to the lost press.
      pointerup: () => {
        isDown = false;
        setTimeout(forget);
      },
      keydown: forget,
      pointercancel: () => (isDown = false),
      // Only the window itself: moving the focus inside the page does not bubble up to here.
      blur: () => (isLost.current ||= isDown),
    };
    const all = Object.entries(listeners);
    for (const [type, listener] of all) addEventListener(type, listener);
    return () => {
      for (const [type, listener] of all) removeEventListener(type, listener);
    };
  }, []);
  return () => !isLost.current;
}
