import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { canMove } from './motion.ts';

export type Present<T> = { readonly item: T; readonly leaving: boolean };
type Gone<T> = { readonly item: T; readonly index: number };

/** The stroke through a finished line, and then the line goes. */
const STAYS_MS = 340;
/** A whole new list is not a finished one. */
const MOST_AT_ONCE = 3;

/** Keeps finished things for a moment, so a person sees which line is done. */
export function useLeaving<T>(items: readonly T[], keyOf: (item: T) => string): readonly Present<T>[] {
  const previous = useRef(items);
  const [gone, setGone] = useState<readonly Gone<T>[]>([]);
  const keys = items.map(keyOf).join('\n');

  useLayoutEffect(() => {
    const current = new Set(items.map(keyOf));
    const removed = previous.current.map((item, index) => ({ item, index })).filter(({ item }) => !current.has(keyOf(item)));

    previous.current = items;

    if (removed.length > 0 && removed.length <= MOST_AT_ONCE && canMove()) setGone(removed);
  }, [keys]);

  useEffect(() => {
    if (gone.length === 0) return;

    const timer = setTimeout(() => setGone([]), STAYS_MS);

    return () => clearTimeout(timer);
  }, [gone]);

  const present: Present<T>[] = items.map((item) => ({ item, leaving: false }));

  gone.forEach(({ item, index }) => present.splice(index, 0, { item, leaving: true }));

  return present;
}
