import { useMemo } from 'preact/hooks';

/** Long enough to skip rows that the mouse only crosses. */
const INTENT_MS = 70;

/** Loads the details of a row while the hand is still on its way to the click. */
export function usePrefetch(load: (() => void) | undefined) {
  return useMemo(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      clearTimeout(timer);
      timer = setTimeout(() => load?.(), INTENT_MS);
    };
    const stop = () => clearTimeout(timer);

    return { onPointerEnter: start, onPointerLeave: stop, onFocus: start, onBlur: stop };
  }, [load]);
}
