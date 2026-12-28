import type { RiskDetail } from '../../model/api.gen.ts';
import { changeRisk } from '../../service/risks.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { isWork } from '../../util/risk-plan.ts';
import { useAction } from '../../util/useAction.ts';
import { FormFailure } from '../form/Form.tsx';
import { useWhy } from '../form/useWhy.tsx';

/** Ends the day of a plan. It is the next step only when everything that the plan needs works. */
export function PlanDone({ risk }: { readonly risk: RiskDetail }) {
  const { state, summary } = risk;
  const action = useAction();
  const why = useWhy();
  const isReady = state.treatment === 'AVOID' || summary.position.proven;

  if (!isWork(state.treatment) || state.doneOn || !isReady) return null;

  function finish() {
    if (why.isMissing()) return;

    void action.run(async () => void (await why.send((changeReason) => changeRisk(risk, { doneOn: toDay(Date.now()), changeReason }))));
  }

  return (
    <>
      {why.field}
      <button type="button" class="button button-main" disabled={action.busy} onClick={finish}>
        {text.risks.planDone}
      </button>
      <FormFailure failure={action.failure} />
    </>
  );
}
