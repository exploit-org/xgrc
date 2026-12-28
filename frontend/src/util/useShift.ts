import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { canMove, fadeIn, moveFrom } from './motion.ts';

const NAMED = '[data-row]';
/** Rows this close to the screen move too, because the page may scroll. In pixels. */
const NEAR = 100;
const FARTHEST = 240;
const SETTLES_MS = 400;

type Positions = ReadonlyMap<string, number>;

/**
 * Rows slide to their new place when the list changes, and new rows fade in. Only rows on the screen move, so a long
 * list costs one measurement.
 *
 * @param key changes together with the order or the number of the rows
 */
export function useShift(table: RefObject<HTMLElement | null>, key: string) {
  const previous = useRef<Positions | null>(null);
  const shownAt = useRef(performance.now());

  useLayoutEffect(() => {
    if (!table.current) return;

    const rows = [...table.current.querySelectorAll<HTMLElement>(NAMED)].map((element) => ({ name: element.dataset['row']!, row: element.closest<HTMLElement>('li')! }));
    const positions = new Map(rows.map(({ name, row }) => [name, row.offsetTop]));
    const before = previous.current;

    previous.current = positions;

    // Late data of the first load is not a change that a person should follow.
    if (!before || !canMove() || performance.now() - shownAt.current < SETTLES_MS) return;

    const { top } = table.current.getBoundingClientRect();
    const visible = rows.filter(({ name }) => {
      const position = top + positions.get(name)!;

      return position > -NEAR && position < window.innerHeight + NEAR;
    });

    for (const { name, row } of visible) {
      const distance = (before.get(name) ?? NaN) - positions.get(name)!;

      if (Number.isNaN(distance)) fadeIn(row);
      // A row from far away would fly over the whole page.
      else if (distance !== 0) moveFrom(row, Math.sign(distance) * Math.min(Math.abs(distance), FARTHEST));
    }
  }, [key]);
}
