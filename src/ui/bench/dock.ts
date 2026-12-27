/**
 * On small screens the bench is docked over the end of the page. This tells the page how much room to
 * leave (`--dock`), lifts the dock over the keyboard of an iPhone (`--keyboard`), and says whether
 * the keyboard of a phone is open. Returns a function that stops it.
 */
export function dock(bench: HTMLElement, setTyping: (isTyping: boolean) => void): () => void {
  const { style } = document.documentElement;
  const view = visualViewport;
  /** Whether the last touch began on the dock. Whoever zooms or presses there wants to see it. */
  let isTouched = false;
  const onTouch = ({ target }: TouchEvent) => {
    isTouched = bench.contains(target as Node);
  };
  const measure = () => {
    style.setProperty('--dock', `${bench.offsetHeight}px`);
    // With very large text a dock would hide the code. The screen, and not the window, because the
    // keyboard makes the window smaller. Zooming with two fingers makes everything as large.
    const zoom = view?.scale ?? 1;
    const isRoomy =
      screen.height / zoom > 30 * parseFloat(getComputedStyle(document.body).fontSize);
    // A dock in use stays. A button that was pressed with a finger keeps the focus, but only the focus
    // of the keyboard, or in the field, is `:focus-visible`.
    const isInUse =
      zoom > 1 &&
      bench.dataset.dock !== 'false' &&
      (isTouched || bench.querySelector(':focus-visible') !== null);
    bench.dataset.dock = String(isRoomy || isInUse);
  };
  const follow = () => {
    // Zooming with two fingers makes the view smaller too, but it is not a keyboard.
    const { scale, offsetTop } = view!;
    const height = view!.height * scale;
    const hidden = innerHeight - height - (scale > 1 ? 0 : offsetTop);
    style.setProperty('--keyboard', `${Math.max(0, hidden)}px`);
    setTyping(
      document.activeElement?.id === 'probe' &&
        height < screen.height * 0.72 &&
        matchMedia('(pointer: coarse)').matches,
    );
  };
  const onView = () => {
    follow();
    measure();
  };
  const observer = new ResizeObserver(measure);
  observer.observe(bench);
  addEventListener('touchstart', onTouch, { passive: true });
  view?.addEventListener('resize', onView);
  view?.addEventListener('scroll', onView);
  return () => {
    observer.disconnect();
    removeEventListener('touchstart', onTouch);
    view?.removeEventListener('resize', onView);
    view?.removeEventListener('scroll', onView);
    style.removeProperty('--dock');
    style.removeProperty('--keyboard');
  };
}
