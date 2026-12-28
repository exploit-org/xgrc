import type { DecidedProposal } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { inOrder } from '../../util/proposal.ts';
import { pathOfTarget } from '../../util/target.ts';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Ago } from '../common/Names.tsx';
import { Mark } from '../common/Square.tsx';

/** What was answered lately. A yes without a second person says so. */
export function DecidedLines({ decided }: { readonly decided: readonly DecidedProposal[] }) {
  const words = text.approvals;
  const { shown, more } = useFold(decided);

  function answerOf({ author, confirmed, decidedBy, comment, ownReason }: DecidedProposal): string {
    const answer = !confirmed && decidedBy === author ? words.takenBackBy(decidedBy) : words.decidedBy(decidedBy, confirmed);

    if (ownReason) return `${answer}, ${words.byThemself(ownReason)}`;

    return comment ? `${answer}. ${comment}` : answer;
  }

  return (
    <>
      <Lines label={words.decided}>
        {shown.map((proposal) => {
          const [first] = inOrder(proposal.items);

          return (
            <Line
              key={proposal.id}
              name={`decided/${proposal.id}`}
              to={first?.target ? pathOfTarget(first.target) : undefined}
              start={<Mark color={proposal.confirmed ? (proposal.ownReason ? 'wait' : 'ok') : 'empty'} />}
              title={inOrder(proposal.items).map(({ name }) => name).join(', ')}
              detail={answerOf(proposal)}
              end={<Ago value={proposal.decidedAt} />}
            />
          );
        })}
      </Lines>
      {more}
    </>
  );
}
