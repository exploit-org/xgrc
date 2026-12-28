import type { Account } from '../../model/api.gen.ts';
import { assignAccount } from '../../service/people.ts';
import { text } from '../../text/text.ts';
import { InlineForm } from '../form/InlineForm.tsx';
import { NOBODY_CHOSEN, OnePerson } from '../form/OnePerson.tsx';
import { useEverybody } from './PersonChoice.tsx';

/** Takes an account from a person: for somebody else, or for nobody while that is not known. */
export function ReleaseForm({ account, personId, onClose }: { readonly account: Account; readonly personId: string; onClose(): void }) {
  const words = text.people.accounts;
  const others = useEverybody().filter(({ id }) => id !== personId);

  return (
    <InlineForm
      initial={NOBODY_CHOSEN}
      action={words.release}
      check={({ id, name }) => (id || name.trim() === '' ? undefined : text.problem.choose)}
      needsReason={() => true}
      onSave={({ id }, reason) => assignAccount(account.id, { personId: id || null, purpose: null, responsibleId: null, reason })}
      onClose={onClose}
    >
      {(chosen, set, problem) => (
        <>
          <p>{words.releaseText}</p>
          <OnePerson label={words.whose} people={others} value={chosen} problem={problem} hint={words.nobodyKnows} onChange={set} />
        </>
      )}
    </InlineForm>
  );
}
