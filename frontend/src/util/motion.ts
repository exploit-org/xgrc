/** Short enough that nobody waits, long enough that the eye follows. In milliseconds. */
export const MOTION = { quick: 120, normal: 180, slow: 220 } as const;

const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

export function canMove(): boolean {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The end state applies in time even when the browser is too busy to draw frames. */
const PATIENCE_MS = 100;

type Move = { readonly duration: number; readonly delay?: number; readonly composite?: CompositeOperation };

export function play(element: Element, frames: Keyframe[], { duration, delay = 0, composite = 'replace' }: Move) {
  const animation = element.animate(frames, { duration, delay, composite, easing: EASE_OUT, fill: 'backwards' });

  setTimeout(() => animation.finish(), delay + duration + PATIENCE_MS);
}

/** Moves something from where it was. A second move in the middle of the first adds up, so nothing jumps. */
export function moveFrom(element: Element, distance: number) {
  play(element, [{ transform: `translateY(${distance}px)` }, { transform: 'translateY(0)' }], { duration: MOTION.normal, composite: 'add' });
}

export function fadeIn(element: Element) {
  play(element, [{ opacity: 0 }, { opacity: 1 }], { duration: MOTION.quick });
}
