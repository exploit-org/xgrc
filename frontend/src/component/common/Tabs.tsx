import type { ComponentChildren } from 'preact';

type Tab<K extends string> = { readonly id: K; readonly name: ComponentChildren; readonly count?: number };
type TabsProps<K extends string> = { readonly tabs: readonly Tab<K>[]; readonly value: K; readonly label: string; onChange(value: K): void };

export function Tabs<K extends string>({ tabs, value, label, onChange }: TabsProps<K>) {
  return (
    <div class="tabs" role="group" aria-label={label}>
      {tabs.map(({ id, name, count }) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>
          {name}
          {count !== undefined && <i>{count}</i>}
        </button>
      ))}
    </div>
  );
}
