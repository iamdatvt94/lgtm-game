type Press = KeyboardEvent | PointerEvent;

const ACTIONS = ['click', 'submit'];
const PRESSES = ['keydown', 'pointerdown'];
const RELEASES = ['keyup', 'pointerup', 'pointercancel', 'blur'];
/** A click follows its release at once with a mouse, and a little later with a finger. */
const CLICK_DELAY = 400;

const listen = (types: string[], listener: (event: never) => void) => {
  for (const type of types) addEventListener(type, listener as EventListener, true);
  return () => {
    for (const type of types) removeEventListener(type, listener as EventListener, true);
  };
};

/** The Enter that started the run repeats while it is held, and that is not a new press. */
const isRepeat = (event: Press) => 'repeat' in event && event.repeat;

/**
 * Calls `skip` at the next key or press. That key or press does nothing else to a button or a form:
 * the player meant to skip, not to approve what is under the pointer, or to pay for another run.
 * Typing and moving the focus still work. Returns a function that stops listening.
 */
export function onSkip(skip: () => void): () => void {
  const stop = listen(PRESSES, (event: Press) => {
    if (isRepeat(event)) return;
    stop();
    absorb();
    skip();
  });
  return stop;
}

/** Stops the clicks and submits of the current press. This outlives the component. */
function absorb(): void {
  let isReleased = false;
  const stops = [
    listen(ACTIONS, (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (isReleased) done();
    }),
    listen(RELEASES, (event: Event) => {
      // Moving the focus sends `blur` too, but only losing the window hides the release.
      if (event.type === 'blur' && event.target !== window) return;
      isReleased = true;
      setTimeout(done, CLICK_DELAY);
    }),
  ];
  const done = () => stops.forEach((stop) => stop());
  // Any later press is a new wish. This does not hear the current one: it is on its way already.
  stops.push(listen(PRESSES, (event: Press) => isRepeat(event) || done()));
}
