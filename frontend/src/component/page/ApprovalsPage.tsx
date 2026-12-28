import { API } from '../../constant/api.ts';
import { home, myWork, proposals as proposalsSchema, type Proposals } from '../../model/api.gen.ts';
import { useHasRole, useOffice, useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { decisionsIn } from '../../util/due.ts';
import { countWeights, partsOf } from '../../util/proposal.ts';
import { useResource } from '../../util/useResource.ts';
import { DecidedLines } from '../approval/DecidedLines.tsx';
import { ProposalCard } from '../approval/ProposalCard.tsx';
import { ProposalList } from '../approval/ProposalList.tsx';
import { Answer } from '../common/Answer.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { EmptyScene } from '../common/Scene.tsx';
import { TodoLines } from '../work/WorkLines.tsx';

/** Everything that needs a second person, in one list. */
export function ApprovalsPage() {
  const words = text.approvals;
  const answers = useAnswers();

  return (
    <>
      <PageTop title={answers ? words.title : words.titleOthers} />
      <Answer state={useResource(API.proposals, proposalsSchema)}>{(all) => <Content all={all} />}</Answer>
    </>
  );
}

/** Whether changes ever wait for this person. */
export function useAnswers(): boolean {
  const approver = useHasRole('APPROVER');
  const { decider } = useUser();

  return approver || decider;
}

function Content({ all: { waiting, decided } }: { readonly all: Proposals }) {
  const words = text.approvals;
  const answers = useAnswers();
  const office = useOffice();
  const forOffice = useResource(office ? API.home : null, home).data?.work;
  const forDecider = useResource(office ? null : API.myWork, myWork).data?.work;
  const work = forOffice ?? forDecider;
  const decisions = work ? decisionsIn(work) : [];
  const { forMe, mine, others } = partsOf(waiting);
  const calm = forMe.length + decisions.length === 0 && (answers || mine.length + others.length === 0);

  return (
    <>
      {forMe.length > 0 && <p class="sentence">{words.sum(countWeights(forMe))}</p>}
      {calm && <EmptyScene>{words.calm}</EmptyScene>}
      {forMe.length > 0 && <ProposalList proposals={forMe} />}
      {decisions.length > 0 && (
        <Section title={words.read} count={decisions.length}>
          <TodoLines items={decisions} label={words.read} />
        </Section>
      )}
      {mine.length > 0 && (
        <Section title={words.mine} count={mine.length}>
          <Cards proposals={mine} />
        </Section>
      )}
      {others.length > 0 && (
        <Section title={words.others} count={others.length}>
          <Cards proposals={others} />
        </Section>
      )}
      {decided.length > 0 && (
        <Section title={words.decided}>
          <DecidedLines decided={decided} />
        </Section>
      )}
    </>
  );
}

function Cards({ proposals }: { readonly proposals: Proposals['waiting'] }) {
  return (
    <div class="proposals">
      {proposals.map((proposal) => (
        <ProposalCard key={proposal.id} proposal={proposal} />
      ))}
    </div>
  );
}
