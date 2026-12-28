import type { ComponentChildren } from 'preact';
import type { RiskDetail } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { isWork } from '../../util/risk-plan.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { Fact, Facts } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { useDecides } from './decider.ts';
import { ResidualForm } from './RatingForms.tsx';

type StatusProps = { readonly risk: RiskDetail };
type PlanStatusProps = StatusProps & { readonly mayChange: boolean };

/** What the company has decided and how far it is. */
export function PlanStatus({ risk, mayChange }: PlanStatusProps) {
  const words = text.risks;
  const { state, summary } = risk;
  const { treatment, transfer, avoidance } = state;
  const parts: Readonly<Record<typeof treatment, () => ComponentChildren>> = {
    MITIGATE: () => (
      <Fact name={words.keyControls}>
        <KeyControls risk={risk} />
      </Fact>
    ),
    ACCEPT: () => <Accepted risk={risk} />,
    TRANSFER: () =>
      transfer && (
        <>
          <Fact name={words.transferTo}>{transfer.vendorId ? <Link to={pathOf('vendors', { id: transfer.vendorId })}>{transfer.name}</Link> : transfer.name}</Fact>
          {transfer.reference && <Fact name={words.reference}>{transfer.reference}</Fact>}
        </>
      ),
    AVOID: () => <Fact name={words.avoidance}>{avoidance}</Fact>
  };

  return (
    <Facts>
      {parts[treatment]()}
      {treatment !== 'ACCEPT' && <Remaining risk={risk} mayChange={mayChange} />}
      {isWork(treatment) && <PlanDay risk={risk} />}
      {summary.state === 'TO_DECIDE' && <DecisionBy risk={risk} />}
    </Facts>
  );
}

function KeyControls({ risk: { summary } }: StatusProps) {
  const words = text.risks;
  const keys = summary.position.protections.filter(({ key }) => key);
  const works = keys.filter(({ status, vouched }) => status === 'PROVEN' || vouched).length;

  return keys.length === 0 ? <span class="open-question">{words.noKeyControl}</span> : <>{words.keysWork(works, keys.length)}</>;
}

function Remaining({ risk, mayChange }: PlanStatusProps) {
  const words = text.risks;
  const { state, method, summary } = risk;
  const { likelihood, impact } = state.residual;
  // The plan ends above the limit, so somebody has to decide about what remains.
  const isAbove = summary.state === 'TO_DECIDE';

  return (
    <Fact name={words.whenFixed} edit={mayChange && ((close) => <ResidualForm risk={risk} onClose={close} />)}>
      <b>{summary.position.expected}</b> <span class={isAbove ? 'open-question' : 'dim'}>{isAbove ? words.above : words.level(method.likelihoods[likelihood] ?? '', method.impacts[impact] ?? '')}</span>
    </Fact>
  );
}

function Accepted({ risk: { state: { acceptance, reason } } }: StatusProps) {
  const words = text.risks;

  return (
    <>
      {acceptance && <Fact name={words.acceptedBy}>{acceptance.acceptedBy.name}</Fact>}
      {acceptance && <Fact name={words.until}>{formatDay(acceptance.until)}</Fact>}
      <Fact name={words.reason}>{acceptance?.reason ?? reason}</Fact>
    </>
  );
}

function PlanDay({ risk: { state: { dueBy, doneOn, treatment }, summary: { overdue } } }: StatusProps) {
  const words = text.risks;

  if (doneOn) return <Fact name={words.planDone}>{formatDay(doneOn)}</Fact>;
  if (!dueBy) return null;

  return (
    <Fact name={treatment === 'AVOID' ? words.from : words.due}>
      {formatDay(dueBy)} {overdue && <span class="problem">{words.overdue.toLowerCase()}</span>}
    </Fact>
  );
}

function DecisionBy({ risk: { decider } }: StatusProps) {
  const words = text.risks;
  const lead = useLead();
  const decides = useDecides(decider);

  return (
    <Fact name={words.decisionBy}>
      {decider?.subject ? decides ? text.people.you : decider.name : <span class="open-question">{text.method.nobody}</span>} {!decider?.subject && lead && <Link to={pathOf('method')}>{words.choose}</Link>}
    </Fact>
  );
}
