import type { ComponentChildren } from 'preact';
import type { PersonSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { namesakeHint, peopleNamed } from '../../util/person.ts';
import { PersonPicker } from './PersonPicker.tsx';

/** What stands in the field, and the ID as soon as it is clear who is meant. */
export type Chosen = { readonly id: string; readonly name: string };

export const NOBODY_CHOSEN: Chosen = { id: '', name: '' };

type OnePersonProps = { readonly label: ComponentChildren; readonly people: readonly PersonSummary[]; readonly value: Chosen; readonly problem?: string; readonly hint?: ComponentChildren; onChange(value: Chosen): void };

/** A field that takes only somebody from the list. */
export function OnePerson({ label, people, value, problem, hint, onChange }: OnePersonProps) {
  const words = text.people.picker;
  const onlyOne = (matching: readonly PersonSummary[]) => (matching.length === 1 ? matching[0]!.id : '');
  const unclear = namesakeHint(value.name, value.id, people);

  return (
    <PersonPicker
      label={label}
      people={people}
      value={value.name}
      problem={unclear ? undefined : problem}
      hint={unclear ? words[unclear] : hint}
      onWrite={(name) => onChange({ id: onlyOne(peopleNamed(name, people)), name })}
      onChoose={({ id, name }) => onChange({ id, name })}
    />
  );
}
