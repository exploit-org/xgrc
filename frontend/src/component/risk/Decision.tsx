import { useState } from 'preact/hooks';
import type { RiskDetail } from '../../model/api.gen.ts';
import { changeRisk } from '../../service/risks.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { isAboveLimit } from '../../util/rating.ts';
import { planOf, problemsOfPlan, toDecision, TREATMENTS, type Plan, type Treatment } from '../../util/risk-plan.ts';
import { Box, Section } from '../common/PageTop.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { useDecides, useIsAlone } from './decider.ts';
import { PlanDone } from './PlanDone.tsx';
import { PlanFields } from './PlanFields.tsx';
import { PlanStatus } from './PlanStatus.tsx';

/** The four decisions about a risk. The present one is marked, and each asks only for what it needs. */
export function Decision({ risk, mayChange = false }: { readonly risk: RiskDetail; /** Whether single values can be changed here too. */ readonly mayChange?: boolean }) {
  const words = text.risks;
  const lead = useLead();
  const { summary, state, decider } = risk;
  const decides = useDecides(decider);
  const [open, setOpen] = useState<Treatment | null>(null);
  const isOpenTo = (treatment: Treatment) => lead || (decides && treatment === 'ACCEPT');
  const needsAnswer = summary.state === 'TO_DECIDE' || summary.overdue;

  return (
    <Section title={words.decision}>
      <div class="choice-pair decisions" role="group" aria-label={words.decision}>
        {TREATMENTS.map((treatment) => (
          <button key={treatment} type="button" class="button" aria-pressed={state.treatment === treatment} aria-expanded={open === treatment} disabled={!isOpenTo(treatment) || summary.waiting !== null} onClick={() => setOpen(open === treatment ? null : treatment)}>
            {words.treatments[treatment]}
          </button>
        ))}
      </div>
      <Box tone={needsAnswer ? 'ask' : 'soft'}>
        {open ? (
          <DecisionForm key={open} risk={risk} treatment={open} onClose={() => setOpen(null)} />
        ) : (
          <>
            <PlanStatus risk={risk} mayChange={mayChange} />
            {lead && !summary.waiting && <PlanDone risk={risk} />}
          </>
        )}
      </Box>
    </Section>
  );
}

type DecisionFormProps = { readonly risk: RiskDetail; readonly treatment: Treatment; onClose(): void };

function DecisionForm({ risk, treatment, onClose }: DecisionFormProps) {
  const { state, method, decider } = risk;
  const alone = useIsAlone(risk.history);
  const today = toDay(Date.now());
  const situation = { method, level: state.level, today, decides: useDecides(decider), alone };
  const problemsOf = (plan: Plan) => problemsOfPlan(plan, situation);
  const isBlocked = (plan: Plan) => problemsOf(plan).accept === 'onlyDecider';
  const initial: Plan = { ...planOf(state, today), treatment };
  // More time for a high risk, or no day any more, needs the person who decides about risks.
  const isLater = (plan: Plan) => {
    const { dueBy } = toDecision(plan, state.level, method);
    const hasDay = isAboveLimit(method, state.level) && state.dueBy !== null && treatment !== 'ACCEPT';

    return hasDay && (dueBy === null || dueBy > state.dueBy!);
  };

  return (
    <InlineForm<Plan> initial={initial} action={text.risks.treatments[treatment]} check={(plan) => (Object.keys(problemsOf(plan)).length > 0 ? text.problem.required : undefined)} needsReason={isLater} onSave={(plan, changeReason) => changeRisk(risk, { ...toDecision(plan, state.level, method), changeReason })} onClose={onClose}>
      {(plan, set, problem) => (
        <PlanFields plan={plan} method={method} level={state.level} alone={alone} deciderName={decider?.name ?? ''} problems={problem || isBlocked(plan) ? problemsOf(plan) : {}} onChange={(change) => set({ ...plan, ...change })} />
      )}
    </InlineForm>
  );
}
