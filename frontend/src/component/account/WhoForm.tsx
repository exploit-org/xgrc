import type { Account } from '../../model/api.gen.ts';
import { assignAccount } from '../../service/people.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { PersonChoice, useEverybody } from '../person/PersonChoice.tsx';

/** The person who uses this account, or used it until they left. */
export function WhoForm({ account, onClose }: { readonly account: Account; onClose(): void }) {
  const words = text.people.strays;
  const people = useEverybody();

  async function save(personId: string, reason: string | null) {
    if (await assignAccount(account.id, { personId, purpose: null, responsibleId: null, reason })) say(words.saved(people.find(({ id }) => id === personId)?.name ?? ''));
  }

  return <PersonChoice others={people} label={words.who} action={words.save} onChoose={save} onClose={onClose} />;
}
