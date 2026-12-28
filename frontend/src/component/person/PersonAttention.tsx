import { useState } from 'preact/hooks';
import type { PersonDetail, PersonSuggestion } from '../../model/api.gen.ts';
import { keepPerson, tellApart } from '../../service/people.ts';
import { say } from '../../service/toast.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { useAction } from '../../util/useAction.ts';
import { Link } from '../common/Link.tsx';
import { Box } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { JoinForm } from './JoinForm.tsx';
import { LeaveForm } from './LeaveForm.tsx';
import { urgencyOf } from './urgency.ts';

/** What is wrong with the accounts of a person, and the answer in the same place. */
export function PersonAttention({ person, busy }: { readonly person: PersonDetail; readonly busy: boolean }) {
  const words = text.people.attention;
  const lead = useLead();
  const { summary, waiting } = person;
  const sentence = urgencyOf({ ...summary, sameAs: null });
  const { attention, sameAs } = summary;
  const asks = attention.includes('LOOKS_LEFT');
  const isGone = attention.includes('LEFT_BUT_OPEN');
  const mayAnswer = lead && !waiting;

  return (
    <>
      {sentence && (
        <Box tone={isGone ? 'bad' : 'ask'}>
          <p>
            <b>{sentence}</b>
          </p>
          {isGone && !asks && <p>{words.closeThem}</p>}
          {!isGone && !asks && <p>{words.turnOn}</p>}
          {asks && mayAnswer && <HasLeft person={person} busy={busy} />}
        </Box>
      )}
      {sameAs && !waiting && <SamePerson key={sameAs.personId} person={person} sameAs={sameAs} mayAnswer={mayAnswer} />}
    </>
  );
}

/** A closed account means that somebody left, or only that the company has moved to another sign-in. */
function HasLeft({ person, busy }: { readonly person: PersonDetail; readonly busy: boolean }) {
  const words = text.people.attention;
  const [answer, setAnswer] = useState<'left' | 'works' | null>(null);
  const close = () => setAnswer(null);

  if (answer === 'left') return <LeaveForm person={person} busy={busy} onClose={close} />;

  if (answer === 'works')
    return (
      <>
        <p class="hint">{words.staysHint}</p>
        <ReasonForm label={words.stays} onReason={(reason) => keepPerson(person.summary.id, reason)} onClose={close} />
      </>
    );

  return (
    <div class="buttons">
      <button type="button" class="button button-main" onClick={() => setAnswer('left')}>
        {words.hasLeft}
      </button>
      <button type="button" class="button" onClick={() => setAnswer('works')}>
        {words.works}
      </button>
    </div>
  );
}

type SamePersonProps = { readonly person: PersonDetail; readonly sameAs: PersonSuggestion; readonly mayAnswer: boolean };

function SamePerson({ person: { summary }, sameAs, mayAnswer }: SamePersonProps) {
  const words = text.people;
  const action = useAction();
  const [joining, setJoining] = useState(false);
  const separate = () =>
    action.run(async () => {
      await tellApart(summary.id, sameAs.personId);
      say(words.attention.toldApart);
    });

  return (
    <Box tone="ask">
      <p>
        <b>
          {words.probablySame('')}
          <Link to={pathOf('people', { id: sameAs.personId })}>{sameAs.name}</Link>
        </b>{' '}
        {words.attention.sameWhy[sameAs.why]}
      </p>
      {mayAnswer && !joining && (
        <div class="buttons">
          <button type="button" class="button button-main" onClick={() => setJoining(true)}>
            {words.attention.same}
          </button>
          {/* An exact number is no guess that somebody could correct. */}
          {sameAs.why !== 'SAME_ACCOUNT' && (
            <button type="button" class="link quiet" disabled={action.busy} onClick={() => void separate()}>
              {words.attention.different}
            </button>
          )}
        </div>
      )}
      <FormFailure failure={action.failure} />
      {joining && <JoinForm id={summary.id} into={{ id: sameAs.personId, name: sameAs.name }} onClose={() => setJoining(false)} />}
    </Box>
  );
}
