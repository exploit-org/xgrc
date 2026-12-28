import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { ProposalView } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { countChanges, FIRST_CHANGES, isQuestion, sharesOf, weightOf } from '../../util/proposal.ts';
import { Avatar } from '../common/Avatar.tsx';
import { Ago } from '../common/Names.tsx';
import { Answer } from './ProposalAnswer.tsx';
import { ProposalItems } from './ProposalItems.tsx';

type ProposalCardProps = {
  readonly proposal: ProposalView;
  readonly named?: boolean;
  /** A box to choose it together with others. */
  readonly choice?: ComponentChildren;
};

/** One change that waits: who, what becomes different, and the answer in the same place. */
export function ProposalCard({ proposal, named, choice }: ProposalCardProps) {
  const words = text.approvals;
  const [all, setAll] = useState(false);
  const weight = weightOf(proposal);
  const shown = sharesOf(proposal, FIRST_CHANGES).reduce((sum, share) => sum + share, 0);
  const hidden = all ? 0 : countChanges(proposal) - shown;

  return (
    <article class="proposal" data-proposal={proposal.id}>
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
      <Answer proposal={proposal} seen={hidden === 0} />
    </article>
  );
}
