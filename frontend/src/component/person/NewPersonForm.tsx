import { API } from '../../constant/api.ts';
import { personDetail, type NewPerson, type PersonSummary } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

const EMAIL = /^[^\s@]+@[^\s@]+$/;

/** Somebody without an account in any place that we read. */
export function NewPersonForm({ onAdded, onClose }: { onAdded(person: PersonSummary): void; onClose(): void }) {
  const words = text.people;
  const save = async (person: NewPerson) => {
    const { summary } = await recordAtOnce('POST', API.people, personDetail, { name: person.name.trim(), email: person.email.trim() });

    onAdded(summary);
  };

  return (
    <InlineForm initial={{ name: '', email: '' }} check={({ name, email }) => (name.trim() === '' ? text.problem.required : EMAIL.test(email.trim()) ? undefined : words.emailWrong)} onSave={save} onClose={onClose}>
      {(person, set, problem) => (
        <>
          <TextField label={words.name} value={person.name} problem={person.name.trim() === '' ? problem : undefined} onChange={(name) => set({ ...person, name })} />
          <TextField label={words.email} value={person.email} hint={words.emailHint} problem={person.name.trim() === '' ? undefined : problem} onChange={(email) => set({ ...person, email })} />
        </>
      )}
    </InlineForm>
  );
}
