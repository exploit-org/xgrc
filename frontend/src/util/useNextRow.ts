import { createContext, type RefObject } from 'preact';
import { useContext, useEffect } from 'preact/hooks';

const DECIDE = '[data-decide]';

/** Which of the open answers on the page comes next. Null while nobody has just answered one. */
export const NextRowContext = createContext<RefObject<number | null>>({ current: null });

/** Remembers where the answer stood, because the row and maybe its whole group is gone afterwards. */
export function useRememberRow(): (row: HTMLElement | null) => void {
  const next = useContext(NextRowContext);

  return (row) => {
    next.current = row ? [...document.querySelectorAll(DECIDE)].findIndex((button) => row.contains(button) || row.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING) : null;
  };
}

/** Puts the cursor on the next open answer as soon as the list has changed. */
export function useNextRow(ids: string) {
  const next = useContext(NextRowContext);

  useEffect(() => {
    if (next.current === null) return;

    const buttons = [...document.querySelectorAll<HTMLElement>(DECIDE)];

    buttons[Math.min(Math.max(next.current, 0), buttons.length - 1)]?.focus();
    next.current = null;
  }, [ids]);
}
