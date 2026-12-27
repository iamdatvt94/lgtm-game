import type { RefObject } from 'preact';

type Press = KeyboardEvent | PointerEvent;

const ACTIONS = ['click', 'submit'];
const PRESSES = ['keydown', 'pointerdown'];
const RELEASES = ['keyup', 'pointerup', 'pointercancel', 'blur'];
/** A click follows its release at once with a mouse, and a little later with a finger. */
const CLICK_DELAY = 400;
/**
 * A release can be lost: macOS sends none for a key that goes up while Cmd is down. A held key
 * repeats, and each repeat shows that it is still down. A held pointer sends nothing.
 */
const LONGEST_SILENCE = { key: 1_500, pointer: 10_000 };

const listen = (types: string[], listener: (event: never) => void) => {
  for (const type of types) addEventListener(type, listener as EventListener, true);
  return () => {
    for (const type of types) removeEventListener(type, listener as EventListener, true);
  };
};

/** The Enter that started the run repeats while it is held, and that is not a new press. */
const isRepeat = (event: Press) => 'repeat' in event && event.repeat;

/** A key goes to the page itself when nothing has the focus, and then it is meant for the bench. */
const isIn = (place: Element, event: Press) =>
  place.contains(event.target as Node) || ('code' in event && event.target === document.body);

/**
 * Calls `skip` at the next key or press in `place`, or anywhere without one. That key or press does
 * nothing else to a button or a form: the player meant to skip, not to approve what is under the
 * pointer, or to pay for another run. Typing and moving the focus still work. Returns a function
 * that stops listening.
 */
export function onSkip(skip: () => void, place?: RefObject<Element | null>): () => void {
  const stop = listen(PRESSES, (event: Press) => {
    if (isRepeat(event) || (place?.current && !isIn(place.current, event))) return;
    stop();
    absorb(event);
    skip();
  });
  return stop;
}

/**
 * Stops the clicks and submits of one press, until that same key or pointer is up. Other presses in
 * the meantime change nothing. This outlives the component.
 */
function absorb(press: Press): void {
  let isReleased = false;
  const isSame = (event: Press) =>
    'code' in press
      ? 'code' in event && event.code === press.code
      : 'pointerId' in event && event.pointerId === press.pointerId;
  const stops = [
    listen(ACTIONS, (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (isReleased) done();
    }),
    listen(RELEASES, (event: Event) => {
      if (event.type === 'blur') {
        // Moving the focus sends `blur` too, but only losing the window can hide the release. The
        // button may still be down when the window comes back, so its click is stopped even then.
        if (event.target === window) isReleased = true;
      } else if (isSame(event as Press)) {
        isReleased = true;
        setTimeout(done, CLICK_DELAY);
      }
    }),
    // After the release, any press is a new wish. The same key going down again also shows that its
    // release was lost. The current press is on its way already, so this does not hear it.
    listen(PRESSES, (event: Press) => {
      if (isRepeat(event)) {
        if (isSame(event)) wait();
      } else if (isReleased || isSame(event)) done();
    }),
  ];
  let limit: ReturnType<typeof setTimeout>;
  const done = () => {
    clearTimeout(limit);
    for (const stop of stops) stop();
  };
  // If a release never arrives, the page must not stay blocked.
  const wait = () => {
    clearTimeout(limit);
    limit = setTimeout(done, LONGEST_SILENCE['code' in press ? 'key' : 'pointer']);
  };
  wait();
}
