import type { Account } from '../../model/api.gen.ts';
import { assignAccount } from '../../service/people.ts';
import { text } from '../../text/text.ts';
import { TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { OnePerson, type Chosen } from '../form/OnePerson.tsx';
import { useOthers } from '../person/PersonChoice.tsx';

type Purpose = { readonly purpose: string; readonly responsible: Chosen };
type PurposeFormProps = { readonly account: Account; readonly initial: Purpose; onClose(): void };

/** An account of a program or of several people. What it is for is the reason that the second person reads. */
export function PurposeForm({ account, initial, onClose }: PurposeFormProps) {
  const words = text.people.strays;
  const people = useOthers(null);
  const isNew = initial.purpose === '';

  function problemOf({ purpose, responsible }: Purpose): string | undefined {
    if (purpose.trim() === '') return text.problem.required;

    return responsible.id ? undefined : text.problem.choose;
  }

  return (
    <InlineForm
      initial={initial}
      check={problemOf}
      onSave={({ purpose, responsible }, reason) => assignAccount(account.id, { personId: null, purpose: purpose.trim(), responsibleId: responsible.id, reason })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <TextField label={words.purpose} value={value.purpose} hint={isNew ? words.purposeHint : undefined} problem={value.purpose.trim() === '' ? problem : undefined} onChange={(purpose) => set({ ...value, purpose })} />
          <OnePerson label={words.responsible} people={people} value={value.responsible} problem={value.purpose.trim() === '' ? undefined : problem} onChange={(responsible) => set({ ...value, responsible })} />
        </>
      )}
    </InlineForm>
  );
}
