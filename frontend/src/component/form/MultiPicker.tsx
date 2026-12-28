import { useState } from 'preact/hooks';
import { text } from '../../text/text.ts';
import { Icon } from '../common/Icon.tsx';
import type { PickItem } from '../../util/filters.ts';
import { Picker } from './Picker.tsx';

type MultiPickerProps = { readonly label: string; readonly items: readonly PickItem[]; readonly value: readonly string[]; readonly problem?: string; onChange(value: readonly string[]): void };

/** Several of many: what is chosen stands as small labels, and the field below adds another one. */
export function MultiPicker({ label, items, value, problem, onChange }: MultiPickerProps) {
  const [query, setQuery] = useState('');
  const chosen = value.map((id) => items.find((item) => item.id === id) ?? { id, name: id });

  function add({ id }: PickItem) {
    setQuery('');
    onChange([...value, id]);
  }

  return (
    <div class="multi">
      <Picker label={label} items={items.filter(({ id }) => !value.includes(id))} value={query} problem={problem} onWrite={setQuery} onChoose={add} />
      {chosen.length > 0 && (
        <ul class="chips" aria-label={label}>
          {chosen.map(({ id, name }) => (
            <li key={id}>
              {name}
              <button type="button" aria-label={`${text.common.remove} ${name}`} onClick={() => onChange(value.filter((item) => item !== id))}>
                <Icon name="close" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
