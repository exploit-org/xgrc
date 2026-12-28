import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';

type FoldingProps = {
  readonly title: ComponentChildren;
  readonly count?: number;
  /** What a person sees without opening it. */
  readonly summary?: ComponentChildren;
  readonly open?: boolean;
  /** Runs only when it is open, so a hundred closed parts cost nothing. */
  readonly children: () => ComponentChildren;
};

/** One part of a long list. It opens in its place, and only then its lines are there. */
export function Folding({ title, count, summary, open: first = false, children }: FoldingProps) {
  const [open, setOpen] = useState(first);

  return (
    <section class="folding" data-open={open || undefined}>
      <button type="button" class="folding-top" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span class="folding-title">
          {title}
          {count !== undefined && <span class="dim"> {count}</span>}
        </span>
        <span class="folding-summary">{summary}</span>
      </button>
      {open && children()}
    </section>
  );
}
