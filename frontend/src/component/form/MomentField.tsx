import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { text } from '../../text/text.ts';
import { fromLocalInput, toLocalInput, zoneName } from '../../util/moment.ts';

type MomentFieldProps = {
  readonly label: ComponentChildren;
  /** A moment as the server knows it, or null while there is none. */
  readonly value: string | null;
  readonly problem?: string;
  /** Somebody can also say that nobody knows it. */
  readonly optional?: boolean;
  onChange(value: string | null): void;
};

/** A day and a time on the clock of the person. */
export function MomentField({ label, value, problem, optional = false, onChange }: MomentFieldProps) {
  const id = useId();
  const words = text.incident;

  return (
    <div class="field moment-field">
      <label for={id}>{label}</label>
      <div>
        <input id={id} type="datetime-local" value={toLocalInput(value)} aria-invalid={problem !== undefined} aria-describedby={`${id}-note`} onInput={(event) => onChange(fromLocalInput(event.currentTarget.value))} />
        <button type="button" class="button small" onClick={() => onChange(new Date().toISOString())}>
          {words.now}
        </button>
        {optional && value !== null && (
          <button type="button" class="button small" onClick={() => onChange(null)}>
            {words.notKnown}
          </button>
        )}
      </div>
      <p id={`${id}-note`} class={problem ? 'problem' : 'hint'} role={problem ? 'alert' : undefined}>
        {problem ?? words.zone(zoneName(Date.now()))}
      </p>
    </div>
  );
}
