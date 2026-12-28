import { FEW, type PickItem } from '../../util/filters.ts';
import { Checks } from './Fields.tsx';
import { MultiPicker } from './MultiPicker.tsx';

type ManyOfProps = { readonly label: string; readonly items: readonly PickItem[]; readonly value: readonly string[]; readonly problem?: string; onChange(value: readonly string[]): void };

/** Several of a list. A short list stands there as a whole, and a long one is searched. */
export function ManyOf({ label, items, value, problem, onChange }: ManyOfProps) {
  if (items.length > FEW) return <MultiPicker label={label} items={items} value={value} problem={problem} onChange={onChange} />;

  return (
    <Checks
      label={label}
      value={value}
      problem={problem}
      options={items.map(({ id, name, detail }) => [
        id,
        <>
          {name} {detail && <span class="dim">{detail}</span>}
        </>
      ])}
      onChange={onChange}
    />
  );
}
