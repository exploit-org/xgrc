import { useEffect, useState } from 'preact/hooks';

const EVERY_MS = 20_000;

/** The time for a running clock. It moves on without a new answer of the server. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), EVERY_MS);

    return () => clearInterval(timer);
  }, []);

  return now;
}
