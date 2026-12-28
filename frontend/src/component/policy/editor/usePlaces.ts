import type { RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

const FIELD = '[data-place]';

/** Without a position the cursor goes to the end of the sentence. */
export type Target = { readonly place: string; readonly start?: number; readonly end?: number };
export type Places = {
  readonly page: RefObject<HTMLDivElement | null>;
  /** Puts the cursor into a sentence as soon as it is on the page. */
  go(target: Target): void;
  /** The sentence before or after the present one. */
  step(from: HTMLElement, by: 1 | -1): void;
};

function fieldsIn(page: HTMLElement | null): readonly HTMLTextAreaElement[] {
  return [...(page?.querySelectorAll<HTMLTextAreaElement>(FIELD) ?? [])];
}

/** Moves the cursor between the sentences of a policy, also after a rule has got another position. */
export function usePlaces(first: Target | null): Places {
  const page = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState(first);

  useLayoutEffect(() => {
    const field = fieldsIn(page.current).find((item) => item.dataset['place'] === target?.place);

    if (!target || !field) return;

    const { start = field.value.length, end = start } = target;

    field.focus({ preventScroll: true });
    field.setSelectionRange(start, end);
    (field.closest('.rule-editor') ?? field).scrollIntoView({ block: 'nearest' });
  }, [target]);

  return {
    page,
    // A new object each time, so going to the same place twice works.
    go: (next) => setTarget({ ...next }),
    step(from, by) {
      const all = fieldsIn(page.current);
      const next = all[all.indexOf(from as HTMLTextAreaElement) + by];

      if (!next) return;

      const at = by > 0 ? 0 : next.value.length;

      next.focus();
      next.setSelectionRange(at, at);
    }
  };
}
