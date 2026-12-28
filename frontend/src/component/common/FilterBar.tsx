import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Route } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { text } from '../../text/text.ts';
import { FEW, hasWords, type Choice, type Filter } from '../../util/filters.ts';
import { changeRoute } from '../../util/route.ts';

type FilterBarProps<T> = {
  readonly route: Route;
  readonly filters: readonly Filter<T>[];
  /** How many lines there are before anything is left out. A short list needs no search. */
  readonly total: number;
  readonly placeholder?: string;
  readonly children?: ComponentChildren;
};

/** Search and filters above a long list. The address keeps them, so a colleague sees the same. */
export function FilterBar<T>({ route, filters, total, placeholder = text.common.search, children }: FilterBarProps<T>) {
  const isFiltered = route.query !== '' || filters.some(({ id }) => route.filters[id]);

  if (total <= FEW && !isFiltered) return children ? <div class="filter-bar">{children}</div> : null;

  const set = (id: string, value: string) => router().replace(changeRoute(route, { filters: { ...route.filters, [id]: value } }));

  return (
    <div class="filter-bar">
      <input class="search" type="search" aria-label={placeholder} placeholder={placeholder} value={route.query} onInput={(event) => router().replace(changeRoute(route, { query: event.currentTarget.value }))} />
      {filters
        .filter(({ choices }) => choices.length > 1)
        .map((filter) => (
          <FilterMenu key={filter.id} name={filter.name} choices={filter.choices} value={route.filters[filter.id] ?? ''} onChange={(value) => set(filter.id, value)} />
        ))}
      {children}
    </div>
  );
}

type FilterMenuProps = { readonly name: string; readonly choices: readonly Choice[]; readonly value: string; onChange(value: string): void };

/** One filter as a small button that says what it does now. Long lists of choices have their own search. */
function FilterMenu({ name, choices, value, onChange }: FilterMenuProps) {
  const element = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const chosen = choices.find(({ id }) => id === value);
  const shown = choices.filter((choice) => hasWords([choice.name], query));

  useEffect(() => {
    if (!open) return;

    const close = (event: Event) => {
      if (event instanceof Event && !element.current?.contains(event.target as Node)) setOpen(false);
    };

    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);

    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
    };
  }, [open]);

  // Before the menu can be seen, so that a quick key never goes to the button behind it.
  useLayoutEffect(() => {
    if (open) element.current?.querySelector<HTMLElement>('.menu input, .menu [aria-checked=true], .menu button')?.focus({ preventScroll: true });
  }, [open]);

  function choose(id: string) {
    setOpen(false);
    setQuery('');
    onChange(id);
    element.current?.querySelector('button')?.focus();
  }

  function press(event: KeyboardEvent) {
    const items = [...(element.current?.querySelectorAll<HTMLElement>('.menu input, .menu button') ?? [])];
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];

    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      setOpen(false);
      element.current?.querySelector('button')?.focus();
    }

    if (!step || !open) return;

    event.preventDefault();
    items[Math.min(Math.max(items.indexOf(document.activeElement as HTMLElement) + step, 0), items.length - 1)]?.focus();
  }

  return (
    <div ref={element} class="filter-menu" onKeyDown={press}>
      <button type="button" class="filter-button" data-active={chosen !== undefined || undefined} aria-expanded={open} onClick={() => setOpen(!open)}>
        {chosen ? `${name}: ${chosen.name}` : name}
      </button>
      {open && (
        <div class="menu" role="menu" aria-label={name}>
          {choices.length > FEW && <input type="search" aria-label={`${text.common.search} ${name}`} placeholder={text.common.search} value={query} onInput={(event) => setQuery(event.currentTarget.value)} />}
          <div class="menu-items">
            {query === '' && (
              <button type="button" role="menuitemradio" aria-checked={!chosen} onClick={() => choose('')}>
                {text.common.all}
              </button>
            )}
            {shown.map((choice) => (
              <button key={choice.id} type="button" role="menuitemradio" aria-checked={choice.id === value} onClick={() => choose(choice.id)}>
                {choice.name}
              </button>
            ))}
            {shown.length === 0 && <p class="dim">{text.common.noMatch}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
