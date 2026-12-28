import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { text } from '../../text/text.ts';
import { findItems, type PickItem } from '../../util/filters.ts';

/** As many as a person reads at once. Whatever is further down is found by another letter. */
const MOST = 7;

type PickerProps<T extends PickItem> = {
  readonly label: ComponentChildren;
  readonly items: readonly T[];
  readonly value: string;
  readonly problem?: string;
  readonly hint?: ComponentChildren;
  readonly placeholder?: string;
  /** Every letter, so somebody can also write a name that is not in the list. */
  onWrite(value: string): void;
  onChoose(item: T): void;
  readonly children?: (item: T) => ComponentChildren;
};

/** Finds one of hundreds: people, systems, vendors or controls. */
export function Picker<T extends PickItem>({ label, items, value, problem, hint, placeholder = text.common.search, onWrite, onChoose, children }: PickerProps<T>) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(0);
  const matching = findItems(items, value);
  const shown = matching.slice(0, MOST);
  const note = problem ?? hint;
  const current = shown[position];

  // On a phone the list would open below the edge or behind the menu.
  useEffect(() => list.current?.scrollIntoView({ block: 'nearest' }), [open, shown.length]);

  function write(next: string) {
    setOpen(true);
    setPosition(0);
    onWrite(next);
  }

  function choose(item: T) {
    setOpen(false);
    onChoose(item);
  }

  function press(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];

    if (step) {
      event.preventDefault();
      setOpen(true);
      setPosition(open ? Math.min(Math.max(position + step, 0), Math.max(shown.length - 1, 0)) : 0);
    }

    if (!open) return;

    // Closes the list first, and only the next time the form around it.
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
    }

    if (event.key === 'Enter' && current && value.trim() !== '' && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      choose(current);
    }
  }

  return (
    <div class="field picker">
      <label for={id}>{label}</label>
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && current ? `${id}-${current.id}` : undefined}
        aria-autocomplete="list"
        aria-invalid={problem !== undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        onClick={() => setOpen(true)}
        onInput={(event) => write(event.currentTarget.value)}
        onKeyDown={press}
        onBlur={() => setOpen(false)}
      />
      {note && (
        <p id={`${id}-note`} class={problem ? 'problem' : 'hint'} role={problem ? 'alert' : undefined}>
          {note}
        </p>
      )}
      {open && items.length > 0 && (
        <ul ref={list} id={`${id}-list`} class="picker-list" role="listbox" aria-label={typeof label === 'string' ? label : undefined}>
          {shown.map((item, index) => (
            // The button of the mouse would take the cursor out of the field and close the list before the click.
            <li key={item.id} id={`${id}-${item.id}`} role="option" aria-selected={index === position} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(item)}>
              {children ? (
                children(item)
              ) : (
                <>
                  <span>{item.name}</span>
                  <span class="dim">{item.detail}</span>
                </>
              )}
            </li>
          ))}
          {matching.length === 0 && <li class="dim">{text.common.noMatch}</li>}
          {matching.length > MOST && <li class="dim">{text.common.more(matching.length - MOST)}</li>}
        </ul>
      )}
    </div>
  );
}
