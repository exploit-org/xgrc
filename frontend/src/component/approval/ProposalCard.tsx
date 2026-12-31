import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ProposalView } from '../../model/api.gen.ts';
import { router } from '../../service/navigation.ts';
import { text } from '../../text/text.ts';
import { countChanges, FIRST_CHANGES, isQuestion, sharesOf, weightOf } from '../../util/proposal.ts';
import { useRoute } from '../../util/useRoute.ts';
import { Avatar } from '../common/Avatar.tsx';
import { Ago } from '../common/Names.tsx';
import { Answer } from './ProposalAnswer.tsx';
import { ProposalItems, useIsShown } from './ProposalItems.tsx';

/** The filter in the address that names one proposal. */
const MARKED = 'proposal';

type ProposalCardProps = {
  readonly proposal: ProposalView;
  readonly named?: boolean;
  /** A box to choose it together with others. */
  readonly choice?: ComponentChildren;
};

/** One change that waits: who, what becomes different, and the answer in the same place. */
export function ProposalCard({ proposal, named, choice }: ProposalCardProps) {
  const words = text.approvals;
  const card = useRef<HTMLElement>(null);
  const marked = useRoute(router()).filters[MARKED] === proposal.id;
  // Whoever comes from a chat wants to answer this one and not to look for it.
  const [all, setAll] = useState(marked);
  const loaded = useIsShown(proposal.items);
  const weight = weightOf(proposal);
  const shown = sharesOf(proposal, FIRST_CHANGES).reduce((sum, share) => sum + share, 0);
  const hidden = all ? 0 : countChanges(proposal) - shown;

  useEffect(() => {
    if (marked) card.current?.scrollIntoView({ block: 'center' });
  }, [marked]);

  return (
    <article ref={card} class="proposal" data-proposal={proposal.id} data-marked={marked || undefined}>
      <header>
        <Avatar name={proposal.author} />
        <span>
          {proposal.mine ? words.byMe : proposal.author}, <Ago value={proposal.proposedAt} />
        </span>
        {choice}
      </header>
      <p class="weight" data-weaker={weight === 'weaker' || undefined}>
        {words.weights[weight]}
        {proposal.important && weight !== 'source' && <>, {words.critical}</>}
      </p>
      <ProposalItems items={proposal.items} limit={all ? undefined : FIRST_CHANGES} named={named} />
      {hidden > 0 && (
        <button type="button" class="link more" onClick={() => setAll(true)}>
          {isQuestion(proposal) ? words.showDetails(hidden) : words.showAll(hidden)}
        </button>
      )}
      <Answer proposal={proposal} seen={hidden === 0} loaded={loaded} />
    </article>
  );
}
