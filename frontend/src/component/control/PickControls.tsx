import { useState } from 'preact/hooks';
import type { ControlSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { Picker } from '../form/Picker.tsx';

export type PickedControl = { readonly controlId: string; readonly main: boolean };
type PickControlsProps = {
  readonly controls: readonly ControlSummary[];
  readonly chosen: readonly PickedControl[];
  /** Without this control nothing works. */
  readonly mainLabel: string;
  readonly otherLabel: string;
  onChange(chosen: readonly PickedControl[]): void;
};

/** A short list of controls with how much each one matters. */
export function PickControls({ controls, chosen, mainLabel, otherLabel, onChange }: PickControlsProps) {
  const words = text.requirement;
  const [query, setQuery] = useState('');
  const titleOf = (id: string) => controls.find((control) => control.id === id)?.title ?? id;
  const others = controls.filter(({ id }) => !chosen.some(({ controlId }) => controlId === id));

  return (
    <div class="picked">
      <ul class="plain">
        {chosen.map(({ controlId, main }) => (
          <li key={controlId}>
            <span>{titleOf(controlId)}</span>
            <select aria-label={titleOf(controlId)} value={main ? 'main' : 'other'} onChange={(event) => onChange(chosen.map((item) => (item.controlId === controlId ? { controlId, main: event.currentTarget.value === 'main' } : item)))}>
              <option value="main">{mainLabel}</option>
              <option value="other">{otherLabel}</option>
            </select>
            <button type="button" class="link quiet" onClick={() => onChange(chosen.filter((item) => item.controlId !== controlId))}>
              {words.remove}
              <span class="visually-hidden"> {titleOf(controlId)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Picker
        label={words.pick}
        items={others.map(({ id, title, area }) => ({ id, name: title, detail: area }))}
        value={query}
        onWrite={setQuery}
        onChoose={({ id }) => {
          setQuery('');
          onChange([...chosen, { controlId: id, main: true }]);
        }}
      />
    </div>
  );
}
