import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { text } from '../../text/text.ts';

export function Facts({ children }: { readonly children: ComponentChildren }) {
  return <dl class="facts">{children}</dl>;
}

type FactProps = {
  readonly name: ComponentChildren;
  readonly children: ComponentChildren;
  /** The form for this one value. It opens below the value and not in another place. */
  readonly edit?: ((close: () => void) => ComponentChildren) | false;
  /** When something else on the page can open the form too. */
  readonly opened?: { readonly open: boolean; set(open: boolean): void };
};

/** A name on the left and a value on the right that can be changed in place. */
export function Fact({ name, children, edit, opened }: FactProps) {
  const [own, setOwn] = useState(false);
  const { open, set: setOpen } = opened ?? { open: own, set: setOwn };

  return (
    <div class="fact">
      <dt>{name}</dt>
      <dd>
        <div class="fact-value">
          <span>{children}</span>
          {edit && (
            <button type="button" class="link quiet" aria-expanded={open} onClick={() => setOpen(!open)}>
              {text.common.change}
              <span class="visually-hidden"> {name}</span>
            </button>
          )}
        </div>
        {edit && open && (
          <div class="box" data-tone="soft">
            {edit(() => setOpen(false))}
          </div>
        )}
      </dd>
    </div>
  );
}

export function More({ title, children }: { readonly title: ComponentChildren; readonly children: ComponentChildren }) {
  return (
    <details>
      <summary>{title}</summary>
      {children}
    </details>
  );
}
