import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { text } from '../../text/text.ts';
import { useGrowing } from '../../util/useGrowing.ts';

type FieldProps = {
  readonly label: ComponentChildren;
  readonly value: string;
  readonly problem?: string;
  readonly hint?: ComponentChildren;
  readonly placeholder?: string;
  /** Marks the field when the problem is written below a group of fields. */
  readonly invalid?: boolean;
  onChange(value: string): void;
};
type Attributes = {
  readonly id: string;
  readonly value: string;
  readonly placeholder: string | undefined;
  readonly 'aria-invalid': boolean;
  readonly 'aria-describedby': string | undefined;
};

function useField({ value, problem, hint, placeholder, invalid = false }: FieldProps): Attributes {
  const id = useId();

  return { id, value, placeholder, 'aria-invalid': invalid || problem !== undefined, 'aria-describedby': problem || hint ? `${id}-note` : undefined };
}

function Frame({ field, attributes, children }: { readonly field: Pick<FieldProps, 'label' | 'problem' | 'hint'>; readonly attributes: Attributes; readonly children: ComponentChildren }) {
  return (
    <div class="field">
      <label for={attributes.id}>{field.label}</label>
      {children}
      <Note id={`${attributes.id}-note`} problem={field.problem} hint={field.hint} />
    </div>
  );
}

function Note({ id, problem, hint }: { readonly id: string; readonly problem?: string; readonly hint?: ComponentChildren }) {
  if (problem)
    return (
      <p id={id} class="problem" role="alert">
        {problem}
      </p>
    );

  return hint ? (
    <p id={id} class="hint">
      {hint}
    </p>
  ) : null;
}

export function TextField({ known, ...field }: FieldProps & { readonly known?: readonly string[] }) {
  const attributes = useField(field);
  const list = `${attributes.id}-list`;

  return (
    <Frame field={field} attributes={attributes}>
      <input {...attributes} type="text" autoComplete="off" list={known ? list : ''} onInput={(event) => field.onChange(event.currentTarget.value)} />
      {known && (
        <datalist id={list}>
          {known.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      )}
    </Frame>
  );
}

/** Digits with a decimal point. A type of number would drop what it does not understand. */
export function NumberField(field: FieldProps) {
  const attributes = useField(field);

  return (
    <Frame field={field} attributes={attributes}>
      <input {...attributes} type="text" inputMode="decimal" autoComplete="off" onInput={(event) => field.onChange(event.currentTarget.value.replace(',', '.'))} />
    </Frame>
  );
}

export function AreaField({ tall, ...field }: FieldProps & { readonly tall?: boolean }) {
  const attributes = useField(field);
  const area = useGrowing(field.value);

  return (
    <Frame field={field} attributes={attributes}>
      <textarea {...attributes} ref={area} data-tall={tall || undefined} onInput={(event) => field.onChange(event.currentTarget.value)} />
    </Frame>
  );
}

/** @param min the first day that fits, for the calendar of the browser */
export function DayField({ min, max, ...field }: FieldProps & { readonly min?: string; readonly max?: string }) {
  const attributes = useField(field);

  return (
    <Frame field={field} attributes={attributes}>
      <input {...attributes} type="date" min={min} max={max} onInput={(event) => field.onChange(event.currentTarget.value)} />
    </Frame>
  );
}

type SelectFieldProps = FieldProps & { readonly options: readonly (readonly [string, string])[]; readonly empty?: string };

export function SelectField({ options, empty, ...field }: SelectFieldProps) {
  const attributes = useField(field);

  return (
    <Frame field={field} attributes={attributes}>
      <select {...attributes} onChange={(event) => field.onChange(event.currentTarget.value)}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
    </Frame>
  );
}

type OptionsProps<V extends string | number> = {
  readonly label: ComponentChildren;
  readonly value: V | null;
  readonly options: readonly (readonly [V, ComponentChildren])[];
  readonly problem?: string;
  onChange(value: V): void;
};

/** A question with a few answers. They look like buttons and work like radio buttons. */
export function Options<V extends string | number>({ label, value, options, problem, onChange }: OptionsProps<V>) {
  const name = useId();

  return (
    <fieldset class="options" aria-describedby={problem ? `${name}-note` : undefined}>
      <legend>{label}</legend>
      <div>
        {options.map(([option, title]) => (
          <label key={option}>
            <input type="radio" name={name} value={option} checked={option === value} onChange={() => onChange(option)} />
            <span>{title}</span>
          </label>
        ))}
      </div>
      <Note id={`${name}-note`} problem={problem} />
    </fieldset>
  );
}

type YesNoProps = { readonly label: ComponentChildren; readonly value: boolean | null; readonly problem?: string; onChange(value: boolean): void };

export function YesNo({ label, value, problem, onChange }: YesNoProps) {
  const chosen = value === null ? null : value ? 'yes' : 'no';

  return (
    <Options
      label={label}
      value={chosen}
      problem={problem}
      options={[
        ['yes', text.common.yes],
        ['no', text.common.no]
      ]}
      onChange={(answer) => onChange(answer === 'yes')}
    />
  );
}

type ChecksProps = { readonly label: ComponentChildren; readonly value: readonly string[]; readonly options: readonly (readonly [string, ComponentChildren])[]; readonly problem?: string; onChange(value: readonly string[]): void };

export function Checks({ label, value, options, problem, onChange }: ChecksProps) {
  const id = useId();
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);

  return (
    <fieldset class="checks" aria-describedby={problem ? `${id}-note` : undefined}>
      <legend>{label}</legend>
      {options.map(([option, title]) => (
        <label key={option}>
          <input type="checkbox" checked={value.includes(option)} onChange={() => toggle(option)} />
          <span>{title}</span>
        </label>
      ))}
      <Note id={`${id}-note`} problem={problem} />
    </fieldset>
  );
}
