import { API } from '../../constant/api.ts';
import { proposals, type Waiting } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { waitsFor } from '../../util/confirmers.ts';
import { useResource } from '../../util/useResource.ts';
import { ProposalCard } from './ProposalCard.tsx';

type WaitingBoxProps = {
  readonly waiting: Waiting | null;
  /** The page lets nobody change anything else in the meantime. */
  readonly locked?: boolean;
  /** The page is about many things, so the card says which one, and a change of another one does not replace it. */
  readonly named?: boolean;
};

/** On the page of a thing: a change of it waits, and the page still shows what holds. */
export function WaitingBox({ waiting, locked = false, named = false }: WaitingBoxProps) {
  const words = text.approvals;
  const lead = useLead();
  const all = useResource(waiting ? API.proposals : null, proposals);

  if (!waiting) return null;

  const proposal = all.data?.waiting.find(({ id }) => id === waiting.id);

  return (
    <section class="waiting-box" aria-label={words.waitsHere}>
      <p>
        <b>{words.waitsHere}.</b> <span class="dim">
          {words.stillHolds} {lead && !locked && !named && words.replaces}
        </span>
      </p>
      {proposal ? <ProposalCard proposal={proposal} named={named} /> : <p>{`${waiting.author}. ${waitsFor(waiting.confirmers, waiting.missingRole)}.`}</p>}
    </section>
  );
}
