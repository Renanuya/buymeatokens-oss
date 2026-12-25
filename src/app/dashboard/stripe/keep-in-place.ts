/**
 * Keeps `el` where it is on the screen while the panels around it fold and unfold. Call it in the click, before
 * anything moves. The reader's own scrolling, clicking or typing takes over.
 */
export function keepInPlace(el: HTMLElement) {
  const start = el.getBoundingClientRect().top;
  // A little longer than a panel's 450ms (payment-feedback.module.css).
  const end = performance.now() + 600;
  const events = ["wheel", "pointerdown", "keydown"] as const;
  let raf = 0;
  const stop = () => {
    cancelAnimationFrame(raf);
    for (const type of events) window.removeEventListener(type, stop);
  };
  const step = (now: number) => {
    const off = el.getBoundingClientRect().top - start;
    if (Math.abs(off) >= 1) window.scrollBy({ top: off, behavior: "instant" });
    if (now < end) raf = requestAnimationFrame(step);
    else stop();
  };
  raf = requestAnimationFrame(step);
  for (const type of events) window.addEventListener(type, stop, { passive: true });
}
