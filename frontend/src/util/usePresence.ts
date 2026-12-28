import { useEffect, useState } from 'preact/hooks';
import { canMove, MOTION } from './motion.ts';

/** Keeps the last value while it leaves the screen. A new value in the meantime takes over at once. */
export function usePresence<T>(value: T | null): { readonly shown: T | null; readonly leaving: boolean } {
  const [last, setLast] = useState(value);

  useEffect(() => {
    if (value !== null) {
      setLast(value);

      return;
    }

    const timer = setTimeout(() => setLast(null), canMove() ? MOTION.normal : 0);

    return () => clearTimeout(timer);
  }, [value]);

  return value !== null ? { shown: value, leaving: false } : { shown: last, leaving: true };
}
