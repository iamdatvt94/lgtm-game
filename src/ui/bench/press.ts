let isDown = false;
let isLost = false;

const forget = () => {
  isLost = false;
};

const listeners = {
  pointerdown: () => {
    isDown = true;
    isLost = false;
  },
  // The click comes right after this, and only that click belongs to the lost press.
  pointerup: () => {
    isDown = false;
    setTimeout(forget);
  },
  pointercancel: () => {
    isDown = false;
  },
  keydown: forget,
  // Only the window itself: moving the focus inside the page does not bubble up to here.
  blur: () => {
    isLost ||= isDown;
  },
};

for (const [type, listener] of Object.entries(listeners)) addEventListener(type, listener);

/**
 * Says whether the click that is being handled is one whole press. A button can be down while the
 * window loses the focus, and the browser still sends its click when the player comes back.
 */
export const isWholePress = (): boolean => !isLost;
