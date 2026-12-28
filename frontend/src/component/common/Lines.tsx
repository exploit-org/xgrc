import type { ComponentChildren, TargetedKeyboardEvent, TargetedMouseEvent } from 'preact';
import { createContext } from 'preact';
import { useContext, useRef, useState } from 'preact/hooks';
import type { Peek } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { openRow } from '../../service/pages.ts';
import { text } from '../../text/text.ts';
import { pathOfPeek } from '../../util/route.ts';
import { usePrefetch } from '../../util/usePrefetch.ts';
import { useShift } from '../../util/useShift.ts';

const ROW = '[data-row]';

/** What stands next to the page now, so its row stays marked. */
export const PeekContext = createContext<Peek | null>(null);

type LinesProps = {
  readonly label: string;
  readonly class?: string;
  /** Changes with the rows, so they slide instead of jumping. */
  readonly shift?: string;
  readonly children: ComponentChildren;
};

/** Every list of the interface. The arrow keys go from line to line. */
export function Lines({ label, class: name = 'lines', shift = '', children }: LinesProps) {
  const list = useRef<HTMLUListElement>(null);

  useShift(list, shift);

  return (
    <ul ref={list} class={name} aria-label={label} onKeyDown={moveBetweenRows}>
      {children}
    </ul>
  );
}

function moveBetweenRows(event: TargetedKeyboardEvent<HTMLUListElement>) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

  const page = event.currentTarget.closest('main') ?? event.currentTarget;
  const rows = [...page.querySelectorAll<HTMLElement>(ROW)];
  const position = rows.indexOf(document.activeElement as HTMLElement);
  const next = rows[position + (event.key === 'ArrowDown' ? 1 : -1)];

  if (position < 0 || !next) return;

  event.preventDefault();
  next.focus();
}

type LineProps = {
  /** Finds the row again when the order changes or its short look closes. */
  readonly name: string;
  /** The page of the line. A line without one only tells something. */
  readonly to?: string;
  /** A short look next to the list on a wide screen. */
  readonly peek?: Peek;
  readonly start?: ComponentChildren;
  readonly title: ComponentChildren;
  readonly detail?: ComponentChildren;
  readonly end?: ComponentChildren;
  /** Finished and on its way out. */
  readonly leaving?: boolean;
  readonly faded?: boolean;
  /** Must stay the same function while the line stays the same. */
  readonly ahead?: () => void;
};

/** One line. Its link covers all of it, so it works with a mouse, a finger and a keyboard, and opens in a new tab. */
export function Line({ name, to, peek, start, title, detail, end, leaving, faded, ahead }: LineProps) {
  const open = useContext(PeekContext);
  const intent = usePrefetch(ahead);
  const address = to ?? (peek && pathOfPeek(peek));
  const selected = peek !== undefined && open?.kind === peek.kind && open.id === peek.id;

  function follow(event: TargetedMouseEvent<HTMLAnchorElement>) {
    if (!isPlainClick(event)) return;

    event.preventDefault();

    if (peek && !to) openRow(peek);
    else if (address) router().open(address);
  }

  return (
    <li class="line" data-selected={selected || undefined} data-leaving={leaving || undefined} data-faded={faded || undefined} aria-hidden={leaving} {...intent}>
      <span class="line-start">{start}</span>
      {address ? (
        <a class="line-title" href={address} data-row={name} aria-current={selected ? 'true' : undefined} tabIndex={leaving ? -1 : undefined} onClick={follow}>
          {title}
        </a>
      ) : (
        <span class="line-title" data-row={name}>
          {title}
        </span>
      )}
      {detail !== undefined && <span class="line-detail">{detail}</span>}
      {end !== undefined && <span class="line-end">{end}</span>}
    </li>
  );
}

/** New tabs and other clicks stay with the browser. */
export function isPlainClick(event: TargetedMouseEvent<HTMLAnchorElement>): boolean {
  return event.button === 0 && ![event.metaKey, event.ctrlKey, event.shiftKey, event.altKey].some(Boolean);
}

const SHORT = { most: 8, first: 6 };

/** A long part of a list starts short. */
export function useFold<T>(items: readonly T[], open = false, { most, first }: { readonly most: number; readonly first: number } = SHORT): { readonly shown: readonly T[]; readonly more: ComponentChildren } {
  const [all, setAll] = useState(open);

  if (all || items.length <= most) return { shown: items, more: null };

  return {
    shown: items.slice(0, first),
    more: (
      <button type="button" class="link more" onClick={() => setAll(true)}>
        {text.common.showAll(items.length - first)}
      </button>
    )
  };
}
