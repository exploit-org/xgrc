import { useEffect, useRef } from 'preact/hooks';
import { POLL_EVERY_MS } from '../constant/api.ts';

/** Asks again and again while the page is visible and still waits for something. */
export function usePolling(active: boolean, ask: () => void, every: number = POLL_EVERY_MS) {
  const latest = useRef(ask);

  latest.current = ask;

  useEffect(() => {
    if (!active) return;

    const timer = setInterval(() => {
      if (!document.hidden) latest.current();
    }, every);

    return () => clearInterval(timer);
  }, [active, every]);
}
