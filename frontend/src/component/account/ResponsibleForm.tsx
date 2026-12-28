import type { Account } from '../../model/api.gen.ts';
import { assignAccount } from '../../service/people.ts';
import { text } from '../../text/text.ts';
import { PersonChoice, useOthers } from '../person/PersonChoice.tsx';

type ResponsibleFormProps = { readonly account: Account; readonly purpose: string; onClose(): void };

/** The purpose stays, and only the person who answers for it changes. One person may do that alone. */
export function ResponsibleForm({ account, purpose, onClose }: ResponsibleFormProps) {
  const save = (responsibleId: string, reason: string | null) => assignAccount(account.id, { personId: null, purpose, responsibleId, reason });

  return <PersonChoice others={useOthers(null)} label={text.people.strays.responsible} action={text.common.save} onChoose={save} onClose={onClose} />;
}
