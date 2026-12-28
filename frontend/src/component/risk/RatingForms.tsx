import type { RiskDetail } from '../../model/api.gen.ts';
import { changeRisk } from '../../service/risks.ts';
import { useMethod } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { isAboveLimit, isHigher, isRated, ratesLike, withLevel, type Rating } from '../../util/rating.ts';
import { dayProblem, isWork } from '../../util/risk-plan.ts';
import { DayField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { RatingFields } from './RatingFields.tsx';

type FormProps = { readonly risk: RiskDetail; onClose(): void };

const OPEN: Rating = { likelihood: null, impact: null };

/** Positions of an older method can mean something else now, so the person answers again. */
function useStart({ method, state }: RiskDetail, field: 'level' | 'residual') {
  const current = useMethod() ?? method;

  return { current, initial: ratesLike(current, method) ? state[field] : OPEN };
}

/** How likely and how bad it is now. */
export function LevelForm({ risk, onClose }: FormProps) {
  const words = text.risks;
  const { state, method } = risk;
  const { current, initial } = useStart(risk, 'level');
  const today = toDay(Date.now());
  const accepted = state.acceptance && { reason: state.acceptance.reason, until: state.acceptance.until, exceptionReason: state.acceptance.exceptionReason };
  // A small risk needs no day. When it grows above the limit, its plan does.
  const asksDay = (level: Rating) => isAboveLimit(current, level) && state.dueBy === null && (isWork(state.treatment) || (state.treatment === 'ACCEPT' && !accepted));
  const isLower = (level: Rating) => isRated(level) && isAboveLimit(method, state.level) && isHigher(current, state.level, level);
  const dayWord = (day: string) => {
    const problem = dayProblem(day, today, true);

    return problem === null ? undefined : { ...text.problem, notHigher: '', onlyDecider: '' }[problem];
  };

  async function save({ level, dueBy }: { readonly level: Rating; readonly dueBy: string }, changeReason: string | null) {
    if (!isRated(level)) return;

    const next = withLevel({ residual: state.residual, treatment: state.treatment, acceptance: accepted }, { likelihood: level.likelihood, impact: level.impact }, current);

    await changeRisk(risk, { changeReason, ...next, ...(asksDay(level) && { dueBy }) });
  }

  return (
    <InlineForm
      initial={{ level: initial, dueBy: '' }}
      check={({ level, dueBy }) => (isRated(level) ? (asksDay(level) ? dayWord(dueBy) : undefined) : text.problem.choose)}
      needsReason={({ level }) => isLower(level)}
      onSave={save}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <RatingFields method={current} value={value.level} problem={problem} onChange={(level) => set({ ...value, level })} />
          {asksDay(value.level) && (
            <>
              {state.treatment === 'ACCEPT' && <p class="open-question">{words.lowersPlan}</p>}
              <DayField label={`${words.treatments.MITIGATE}: ${words.until.toLowerCase()}`} value={value.dueBy} problem={problem} onChange={(dueBy) => set({ ...value, dueBy })} />
            </>
          )}
        </>
      )}
    </InlineForm>
  );
}

/** What remains after the plan. */
export function ResidualForm({ risk, onClose }: FormProps) {
  const words = text.risks;
  const { state } = risk;
  const { current, initial } = useStart(risk, 'residual');
  const isTooHigh = (rating: Rating) => isHigher(current, rating, state.level);

  return (
    <InlineForm<Rating>
      initial={initial}
      check={(rating) => (isRated(rating) ? (isTooHigh(rating) ? words.notHigher : undefined) : text.problem.choose)}
      onSave={async (rating, changeReason) => isRated(rating) && changeRisk(risk, { changeReason, residual: { likelihood: rating.likelihood, impact: rating.impact } })}
      onClose={onClose}
    >
      {(rating, set, problem) => (
        <>
          <RatingFields method={current} value={rating} problem={problem} later onChange={set} />
          {isTooHigh(rating) && <p class="problem">{words.notHigher}</p>}
        </>
      )}
    </InlineForm>
  );
}
