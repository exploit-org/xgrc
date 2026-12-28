import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { text } from '../../text/text.ts';
import { formatSpan, fromSpan, MINUTES, toSpan, UNITS, type Span } from '../../util/span.ts';
import { Options } from './Fields.tsx';

const OTHER = 'other';

type SpanInputProps = { readonly label: string; readonly value: number | null; readonly invalid?: boolean; onChange(minutes: number | null): void };

/** A number and its unit in one line. */
export function SpanInput({ label, value, invalid = false, onChange }: SpanInputProps) {
  const words = text.recovery;
  const [span, setSpan] = useState<Span>(() => toSpan(value));
  const change = (part: Partial<Span>) => {
    const next = { ...span, ...part };

    setSpan(next);
    onChange(fromSpan(next));
  };

  return (
    <div class="span-input" role="group" aria-label={label}>
      <input type="text" inputMode="numeric" autoComplete="off" aria-label={`${label}, ${words.amount}`} aria-invalid={invalid} value={span.amount} onInput={(event) => change({ amount: event.currentTarget.value })} />
      <select aria-label={`${label}, ${words.unit}`} value={span.unit} onChange={(event) => change({ unit: UNITS.find((unit) => unit === event.currentTarget.value) ?? 'hours' })}>
        {UNITS.map((unit) => (
          <option key={unit} value={unit}>
            {words.units[unit]}
          </option>
        ))}
      </select>
    </div>
  );
}

type SpanFieldProps = {
  readonly label: ComponentChildren;
  /** The same as plain words, for the field with an own number. */
  readonly name: string;
  readonly value: number | null;
  readonly choices: readonly number[];
  readonly problem?: string;
  onChange(minutes: number | null): void;
};

/** A few usual times as buttons, and any other one as a number. */
export function SpanField({ label, name, value, choices, problem, onChange }: SpanFieldProps) {
  const words = text.recovery;
  const [own, setOwn] = useState(value !== null && !choices.includes(value));
  const isOther = own || (value !== null && !choices.includes(value));
  const nameOf = (minutes: number) => (minutes === MINUTES.month ? words.longer : formatSpan(minutes));

  function choose(choice: string | number) {
    setOwn(choice === OTHER);

    if (typeof choice === 'number') onChange(choice);
  }

  return (
    <div class="span-field">
      <Options<string | number> label={label} value={isOther ? OTHER : value} problem={problem} options={[...choices.map((minutes) => [minutes, nameOf(minutes)] as const), [OTHER, words.other]]} onChange={choose} />
      {isOther && <SpanInput label={name} value={value} invalid={problem !== undefined} onChange={onChange} />}
    </div>
  );
}
