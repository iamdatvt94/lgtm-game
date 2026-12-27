/**
 * On small screens the bench is docked over the end of the page. This tells the page how much room to
 * leave (`--dock`), lifts the dock over the keyboard of an iPhone (`--keyboard`), and says whether
 * the keyboard of a phone is open. Returns a function that stops it.
 */
export function dock(bench: HTMLElement, setTyping: (isTyping: boolean) => void): () => void {
  const { style } = document.documentElement;
  const view = visualViewport;
  /** Whether the middle of what a zoomed screen shows is on the dock. */
  const isSeen = () => view!.offsetTop + view!.height / 2 > bench.getBoundingClientRect().top;
  const measure = () => {
    style.setProperty('--dock', `${bench.offsetHeight}px`);
    // With very large text a dock would hide the code. The screen, and not the window, because the
    // keyboard makes the window smaller. Zooming with two fingers makes everything as large.
    const zoom = view?.scale ?? 1;
    const isRoomy =
      screen.height / zoom > 30 * parseFloat(getComputedStyle(document.body).fontSize);
    // Whoever zooms in on the dock wants to see the dock, so it stays until they look at the code.
    const isInUse =
      zoom > 1 &&
      bench.dataset.dock === 'true' &&
      (bench.contains(document.activeElement) || isSeen());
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
  view?.addEventListener('resize', onView);
  view?.addEventListener('scroll', onView);
  return () => {
    observer.disconnect();
    view?.removeEventListener('resize', onView);
    view?.removeEventListener('scroll', onView);
    style.removeProperty('--dock');
    style.removeProperty('--keyboard');
  };
}
