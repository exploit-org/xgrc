import type { Peek } from '../model/route.ts';
import { changeRoute, parseRoute, pathOf, pathOfPeek } from '../util/route.ts';
import { router } from './navigation.ts';

/** Below this width the page and a window next to it would both be too narrow to work in. */
export const WIDE = '(min-width: 1181px)';
const ROW = '[data-row]';

/** While a person walks through the rows, the way back is still the page and not every single row. */
let walking = false;

export function isWide(): boolean {
  return window.matchMedia(WIDE).matches;
}

/** A short look next to the list, or the page itself when there is no room for both. */
export function openRow(peek: Peek) {
  if (!isWide()) return router().open(pathOfPeek(peek));

  const path = changeRoute(parseRoute(router().location()), { peek });

  if (walking) router().replace(path);
  else router().open(path);
}

export function closePeek() {
  router().open(changeRoute(parseRoute(router().location()), { peek: null }));
}

export function openPage(...[page, options]: Parameters<typeof pathOf>) {
  router().open(pathOf(page, options));
}

/** Shows the row before or after the one that is open now. */
export function walkRows(current: Element | null, step: 1 | -1) {
  const rows = [...document.querySelectorAll<HTMLElement>(ROW)];
  const next = current ? rows[rows.indexOf(current as HTMLElement) + step] : undefined;

  if (!next) return;

  walking = true;
  next.click();
  walking = false;
  next.scrollIntoView({ block: 'nearest' });
}
