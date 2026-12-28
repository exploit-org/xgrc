import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { personSummary, type PersonSuggestion, type StrayAccount } from '../../model/api.gen.ts';
import { assignAccount } from '../../service/people.ts';
import { say } from '../../service/toast.ts';
import { useRunsArea } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { byDanger, lacksSecondFactor } from '../../util/account.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useLeaving } from '../../util/useLeaving.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { useFold } from '../common/Lines.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { NOBODY_CHOSEN } from '../form/OnePerson.tsx';
import { AccountMark } from '../person/AccountMark.tsx';
import { AccountHead } from './AccountHead.tsx';
import { PurposeForm } from './PurposeForm.tsx';
import { ResponsibleForm } from './ResponsibleForm.tsx';
import { WhoForm } from './WhoForm.tsx';

const PEOPLE = array(personSummary);
/** A first reading can find hundreds. */
const FOLD = { most: 24, first: 20 };

/** Accounts that nobody has claimed. The most powerful ones stand first. */
export function Strays({ strays }: { readonly strays: readonly StrayAccount[] }) {
  const words = text.people.strays;
  // Asked once and not by every line.
  const left = new Set((useResource(API.people, PEOPLE).data ?? []).filter(({ active }) => !active).map(({ id }) => id));
  const { shown, more } = useFold(strays.toSorted(byDanger), false, FOLD);
  const present = useLeaving(shown, ({ account }) => account.id);

  if (present.length === 0) return <p class="calm">{words.calm}</p>;

  return (
    <Section title={words.title}>
      <ul class="accounts" aria-label={words.title}>
        {present.map(({ item, leaving }) => (
          <Stray key={item.account.id} stray={item} leaving={leaving} hasLeft={left.has(item.suggestion?.personId ?? '')} />
        ))}
      </ul>
      {more}
    </Section>
  );
}

type StrayProps = { readonly stray: StrayAccount; readonly leaving: boolean; /** The suggested person does not work here any more. */ readonly hasLeft: boolean };

function Stray({ stray, leaving, hasLeft }: StrayProps) {
  const { account, suggestion, purpose, waiting } = stray;
  const mayAssign = useRunsArea('people');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const close = () => setAnswer(null);

  return (
    <li data-leaving={leaving || undefined} aria-hidden={leaving}>
      <AccountMark account={account} bad={account.administrator === 'YES' || lacksSecondFactor(account)} silent />
      <div class="account-row">
        <AccountHead account={account}>
          {purpose && <Abandoned stray={stray} />}
          {suggestion && <Because suggestion={suggestion} hasLeft={hasLeft} />}
        </AccountHead>
        {mayAssign && !waiting && answer === null && <Answers stray={stray} onAnswer={setAnswer} />}
        {waiting && <WaitingBox waiting={waiting} locked />}
        {answer && (
          <Box>
            {answer === 'other' && <WhoForm account={account} onClose={close} />}
            {answer === 'notPerson' && <PurposeForm account={account} initial={{ purpose: '', responsible: NOBODY_CHOSEN }} onClose={close} />}
            {answer === 'responsible' && purpose && <ResponsibleForm account={account} purpose={purpose} onClose={close} />}
          </Box>
        )}
      </div>
    </li>
  );
}

/** What the account is for is known. Only somebody who answers for it is missing. */
function Abandoned({ stray: { purpose, responsible } }: { readonly stray: StrayAccount }) {
  return (
    <p>
      {purpose}. {responsible && <span class="problem">{text.owner.left(responsible.name)}</span>}
    </p>
  );
}

type Answer = 'other' | 'notPerson' | 'responsible';
type AnswersProps = { readonly stray: StrayAccount; onAnswer(answer: Answer): void };

/** With a suggestion, one click is enough and the other answers stay quiet. */
function Answers({ stray: { account: { id, login }, suggestion, purpose }, onAnswer }: AnswersProps) {
  const words = text.people.strays;
  const look = suggestion || purpose ? 'link quiet' : 'button small';

  return (
    <div class="buttons">
      {suggestion && <Yes accountId={id} suggestion={suggestion} />}
      {purpose && (
        <button type="button" class="button small" onClick={() => onAnswer('responsible')}>
          {words.nextResponsible}
          <span class="visually-hidden"> {login}</span>
        </button>
      )}
      <button type="button" class={look} onClick={() => onAnswer('other')}>
        {suggestion ? words.other : words.someone}
        <span class="visually-hidden"> {login}</span>
      </button>
      {!purpose && (
        <button type="button" class={look} onClick={() => onAnswer('notPerson')}>
          {words.notPerson}
          <span class="visually-hidden"> {login}</span>
        </button>
      )}
    </div>
  );
}

/** Why the server thinks of this person. When they have already left, the account is an open door. */
function Because({ suggestion: { name, why }, hasLeft }: { readonly suggestion: PersonSuggestion; readonly hasLeft: boolean }) {
  const words = text.people;

  return (
    <p class="account-facts">
      <span>
        {name}: {words.strays.because[why]}
      </span>
      {hasLeft && <span class="problem">{words.left}</span>}
    </p>
  );
}

function Yes({ accountId, suggestion: { personId, name } }: { readonly accountId: string; readonly suggestion: PersonSuggestion }) {
  const words = text.people.strays;
  const action = useAction();
  const accept = () =>
    action.run(async () => {
      if (await assignAccount(accountId, { personId, purpose: null, responsibleId: null, reason: null })) say(words.saved(name));
    });

  return (
    <>
      <button type="button" class="button small" disabled={action.busy} onClick={() => void accept()}>
        {words.yes(name)}
      </button>
      <FormFailure failure={action.failure} />
    </>
  );
}
