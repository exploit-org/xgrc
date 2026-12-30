import { useState } from 'preact/hooks';
import type { OwnershipProposal } from '../../model/api.gen.ts';
import { acceptAll, answerOffer } from '../../service/ownerships.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { useAction } from '../../util/useAction.ts';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Section } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ICON_OF_KIND } from '../person/responsibility.ts';

const FOLD = { most: 5, first: 4 };
/** For fewer, the buttons of the lines are enough. */
const MANY = 3;

/** Nobody looks after a system, a risk or a vendor without agreeing to it. */
export function Offers({ offers }: { readonly offers: readonly OwnershipProposal[] }) {
  const words = text.work;
  const { shown, more } = useFold(offers, false, FOLD);
  // Nobody accepts a name that is not on the screen.
  const mayAcceptAll = offers.length >= MANY && more === null;

  if (offers.length === 0) return null;

  return (
    <Section title={words.offers} count={offers.length}>
      <Lines class="lines work-lines offer-lines" label={words.offers}>
        {shown.map((offer) => (
          <Offer key={`${offer.kind}/${offer.id}`} offer={offer} />
        ))}
      </Lines>
      {more}
      {mayAcceptAll && <AcceptAll offers={shown} />}
    </Section>
  );
}

function Offer({ offer }: { readonly offer: OwnershipProposal }) {
  const words = text.work;
  const { kind, id, name } = offer;
  const { busy, failure, run } = useAction();
  const about = <span class="visually-hidden">: {name}</span>;
  const answer = (accept: boolean) =>
    void run(async () => {
      if (await answerOffer(offer, accept)) say(accept ? words.accepted : words.declined);
    });

  return (
    <>
      <Line
        name={`offer/${kind}/${id}`}
        start={<Icon name={ICON_OF_KIND[kind]} />}
        title={name}
        detail={text.people.kinds[kind]}
        end={
          <>
            <button type="button" class="button small" disabled={busy} onClick={() => answer(true)}>
              {words.accept}
              {about}
            </button>
            <button type="button" class="button small" disabled={busy} onClick={() => answer(false)}>
              {words.decline}
              {about}
            </button>
          </>
        }
      />
      {failure && (
        <li class="line-answer">
          <FormFailure failure={failure} />
        </li>
      )}
    </>
  );
}

function AcceptAll({ offers }: { readonly offers: readonly OwnershipProposal[] }) {
  const words = text.work;
  const { busy, failure, run } = useAction();
  const [done, setDone] = useState<number | null>(null);
  const accept = () =>
    run(async () => {
      setDone(0);

      try {
        const waiting = await acceptAll(offers, setDone);

        say(words.acceptedAll(offers.length - waiting, waiting));
      } finally {
        setDone(null);
      }
    });

  return (
    <div class="after-lines">
      <button type="button" class="button small" disabled={busy} onClick={() => void accept()}>
        {done === null ? words.acceptAll(offers.length) : words.accepting(done, offers.length)}
      </button>
      <FormFailure failure={failure} />
    </div>
  );
}
