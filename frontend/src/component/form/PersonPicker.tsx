import type { ComponentChildren } from 'preact';
import type { PersonSummary } from '../../model/api.gen.ts';
import { useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { certainFirst } from '../../util/person.ts';
import { Avatar } from '../common/Avatar.tsx';
import { Picker } from './Picker.tsx';

type PersonPickerProps = {
  readonly label: ComponentChildren;
  readonly people: readonly PersonSummary[];
  readonly value: string;
  readonly problem?: string;
  readonly hint?: ComponentChildren;
  onWrite(value: string): void;
  onChoose(person: PersonSummary): void;
};

/** Finds one person among hundreds. The address tells two people of one name apart. */
export function PersonPicker({ people, ...props }: PersonPickerProps) {
  const words = text.people;
  const { personId } = useUser();

  return (
    <Picker {...props} items={certainFirst(people).map((person) => ({ ...person, detail: person.email }))} placeholder={words.picker.search}>
      {({ id, name, email, active }) => (
        <>
          <Avatar name={name} />
          <span>
            {name}
            {id === personId && <span class="dim">, {words.you}</span>}
          </span>
          <span class="dim">{email}</span>
          {!active && <span class="problem">{words.left}</span>}
        </>
      )}
    </Picker>
  );
}
