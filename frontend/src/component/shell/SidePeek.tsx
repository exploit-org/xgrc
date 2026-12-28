import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import type { Peek } from '../../model/route.ts';
import { closePeek, walkRows } from '../../service/pages.ts';
import { text } from '../../text/text.ts';

const OPEN_ROW = '[data-row][aria-current=true]';

type SidePeekProps = {
  readonly peek: Peek;
  /** Closed, but still on its way out. */
  readonly leaving: boolean;
  readonly children: ComponentChildren;
};

/** Takes the focus when it opens and gives it back to the row when it closes. The arrow keys go to the next row. */
export function SidePeek({ peek, leaving, children }: SidePeekProps) {
  const element = useRef<HTMLElement>(null);
  const opener = useRef<Element | null>(null);

  useLayoutEffect(() => {
    if (!leaving) opener.current = document.querySelector(OPEN_ROW) ?? opener.current ?? document.activeElement;
  }, [leaving, peek.kind, peek.id]);

  useEffect(() => {
    if (leaving) returnFocus(opener.current, element.current);
    else element.current?.focus({ preventScroll: true });
  }, [leaving, peek.kind, peek.id]);

  useEffect(() => {
    if (leaving) return;

    const press = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') closePeek();
      if (event.target === element.current && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault();
        walkRows(document.querySelector(OPEN_ROW), event.key === 'ArrowDown' ? 1 : -1);
      }
    };

    document.addEventListener('keydown', press);

    return () => document.removeEventListener('keydown', press);
  }, [leaving]);

  return (
    <aside ref={element} class="peek" aria-label={text.common.preview} tabIndex={-1} data-leaving={leaving || undefined} inert={leaving}>
      {children}
    </aside>
  );
}

/** A page that opened in the meantime has already taken the focus. */
function returnFocus(opener: Element | null, peek: HTMLElement | null) {
  const free = document.activeElement === document.body || peek?.contains(document.activeElement);

  if (!free) return;

  const target = opener instanceof HTMLElement && opener.isConnected && opener !== document.body ? opener : document.getElementById('page');

  target?.focus({ preventScroll: true });
}
