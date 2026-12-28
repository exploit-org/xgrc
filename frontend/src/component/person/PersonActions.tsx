import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { accounts, personDetail, type Accounts, type PersonDetail } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { assignAccount, changePerson, erasePerson } from '../../service/people.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { useResource } from '../../util/useResource.ts';
import { Box, Section } from '../common/PageTop.tsx';
import { SelectField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { JoinForm } from './JoinForm.tsx';
import { LeaveForm } from './LeaveForm.tsx';
import { PersonChoice, useOthers } from './PersonChoice.tsx';

type Action = 'leave' | 'handover' | 'account' | 'join' | 'back' | 'erase';
type FormProps = { readonly person: PersonDetail; onClose(): void };

/** Everything that can be done about one person. One question is open at a time. */
export function PersonActions({ person, busy }: { readonly person: PersonDetail; readonly busy: boolean }) {
  const words = text.people.actions;
  const [open, setOpen] = useState<Action | null>(null);
  const { active, attention, erased, id } = person.summary;
  const close = () => setOpen(null);
  const names: Readonly<Record<Action, string>> = { leave: words.leave, handover: text.people.handover, account: words.account, join: words.join, back: words.back, erase: words.erase };
  const forms: Readonly<Record<Action, () => ComponentChildren>> = {
    leave: () => <LeaveForm person={person} busy={busy} onClose={close} />,
    handover: () => <HandoverForm person={person} onClose={close} />,
    account: () => <MoreAccounts person={person} onClose={close} />,
    join: () => <JoinForm id={id} onClose={close} />,
    back: () => <ReturnForm person={person} onClose={close} />,
    erase: () => <EraseForm person={person} onClose={close} />
  };

  // The box above has already asked whether the person left.
  const mayLeave = active && !attention.includes('LOOKS_LEFT');
  const actions: readonly Action[] = [...(mayLeave ? ['leave' as const] : []), ...(busy ? ['handover' as const] : []), 'account', 'join', ...(active ? [] : (['back', 'erase'] as const))];

  if (erased) return null;

  return (
    <Section title={words.title}>
      <div class="buttons">
        {actions.map((action) => (
          <button key={action} type="button" class="button small" aria-expanded={open === action} onClick={() => setOpen(open === action ? null : action)}>
            {names[action]}
          </button>
        ))}
      </div>
      {open && <Box key={open}>{forms[open]()}</Box>}
    </Section>
  );
}

function HandoverForm({ person: { summary }, onClose }: FormProps) {
  const words = text.people;
  const others = useOthers(summary.id);
  const save = async (to: string) => {
    if (await record('POST', itemPath(API.people, summary.id, 'handover'), personDetail, { to })) say(words.handedOver);
  };

  return <PersonChoice others={others} action={words.handover} hintFor={words.handoverText} onChoose={save} onClose={onClose} />;
}

function MoreAccounts({ person: { summary }, onClose }: FormProps) {
  const words = text.people;
  const strays = (useResource(API.accounts, accounts).data as Accounts | null)?.strays.filter(({ waiting }) => !waiting) ?? [];

  if (strays.length === 0) return <p>{words.actions.accountNone}</p>;

  return (
    <InlineForm
      initial={strays.find(({ suggestion }) => suggestion?.personId === summary.id)?.account.id ?? ''}
      action={words.actions.accountSave}
      check={(id) => (id ? undefined : text.problem.choose)}
      onSave={(id, reason) => assignAccount(id, { personId: summary.id, purpose: null, responsibleId: null, reason })}
      onClose={onClose}
    >
      {(id, set, problem) => (
        <SelectField label={words.actions.accountWhich} value={id} empty={text.common.choose} problem={problem} options={strays.map(({ account }) => [account.id, `${words.providers[account.provider]}: ${account.login}`])} onChange={set} />
      )}
    </InlineForm>
  );
}

function ReturnForm({ person, onClose }: FormProps) {
  const words = text.people.actions;

  return (
    <>
      <p>{words.backText}</p>
      <ReasonForm label={text.common.why} action={words.back} onReason={(reason) => changePerson(person, { leftOn: null, reason })} onClose={onClose} />
    </>
  );
}

/** The person reads what goes and what stays before they ask for it. */
function EraseForm({ person: { summary }, onClose }: FormProps) {
  const words = text.people.actions;

  return (
    <>
      <p>{words.eraseText}</p>
      <p>
        <b>{words.eraseStays}</b>
      </p>
      <ul class="bullets">
        {words.stays.map((what) => (
          <li key={what}>{what}</li>
        ))}
      </ul>
      <ReasonForm label={text.common.why} action={words.eraseSave} onReason={(reason) => erasePerson(summary.id, reason)} onClose={onClose} />
    </>
  );
}
