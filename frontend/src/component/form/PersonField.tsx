import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { personSummary, type Owner, type OwnerInput } from '../../model/api.gen.ts';
import { useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { addressed, namesakeHint, personNamed } from '../../util/person.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { PersonPicker } from './PersonPicker.tsx';

const PEOPLE = array(personSummary);

const NOBODY: OwnerInput = { personId: null, name: '' };

type PersonFieldProps = { readonly label: ComponentChildren; /** Null while nobody was chosen. */ readonly value: OwnerInput | null; readonly problem?: string; /** What happens when the person chooses themself. */ readonly own?: string; onChange(value: OwnerInput): void };

/** A person from the list, or the name of a team. Another person is asked before anything counts. */
export function PersonField({ label, value: chosen, problem, own, onChange }: PersonFieldProps) {
  const value = chosen ?? NOBODY;
  const user = useUser();
  const people = (useResource(API.people, PEOPLE).data ?? []).filter(({ active }) => active);
  const late = value.personId === null ? personNamed(value.name, people) : null;

  // Somebody can type faster than the list arrives, and then it would stay a name that nobody asks.
  useEffect(() => {
    if (late) onChange({ personId: late.id, name: value.name });
  }, [late?.id, value.name]);

  function hintOf(): string | undefined {
    const { personId, name } = value;
    const unclear = namesakeHint(name, personId, people);

    if (unclear) return text.people.picker[unclear];
    if (personId === null) return undefined;

    return personId === user.personId ? own : text.owner.offerHint(addressed(name, personId, people));
  }

  return (
    <PersonPicker
      label={label}
      people={people}
      value={value.name}
      problem={problem}
      hint={hintOf()}
      onWrite={(name) => onChange({ personId: personNamed(name, people)?.id ?? null, name })}
      onChoose={({ id, name }) => onChange({ personId: id, name })}
    />
  );
}

export function toInput(owner: Owner | null): OwnerInput {
  return owner ? { personId: owner.personId, name: owner.name } : NOBODY;
}
