import { API } from '../../constant/api.ts';
import { controlSummary, vendorSummary, type Method } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import type { Rating } from '../../util/rating.ts';
import { isAboveLimit, isOnlyPromised } from '../../util/rating.ts';
import type { Plan, PlanField, PlanProblem } from '../../util/risk-plan.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { PickControls } from '../control/PickControls.tsx';
import { AreaField, DayField, TextField } from '../form/Fields.tsx';
import { Picker } from '../form/Picker.tsx';
import { RatingFields } from './RatingFields.tsx';

const CONTROLS = array(controlSummary);
const VENDORS = array(vendorSummary);

type PlanFieldsProps = {
  readonly plan: Plan;
  readonly method: Method;
  readonly level: Rating;
  readonly alone: boolean;
  readonly deciderName: string;
  readonly problems: Partial<Record<PlanField, PlanProblem>>;
  onChange(change: Partial<Plan>): void;
};
type PartProps = PlanFieldsProps & { readonly wordOf: (field: PlanField) => string | undefined };

/** Only the questions of the chosen decision. */
export function PlanFields(props: PlanFieldsProps) {
  const { problems, deciderName } = props;
  const words: Readonly<Record<PlanProblem, string>> = { ...text.problem, notHigher: text.risks.notHigher, onlyDecider: text.risks.onlyDecider(deciderName) };
  const wordOf = (field: PlanField) => (problems[field] ? words[problems[field]] : undefined);
  const Fields = { MITIGATE: Mitigate, ACCEPT: Accept, TRANSFER: Transfer, AVOID: Avoid }[props.plan.treatment];

  return <Fields {...props} wordOf={wordOf} />;
}

function Mitigate(props: PartProps) {
  const { plan, onChange, wordOf } = props;
  const controls = useResource(API.controls, CONTROLS).data ?? [];

  return (
    <>
      <fieldset>
        <legend>{text.risks.protections}</legend>
        <PickControls
          controls={controls}
          chosen={plan.protections.map(({ controlId, key }) => ({ controlId, main: key }))}
          mainLabel={text.risks.key}
          otherLabel={text.risks.helps}
          onChange={(next) => onChange({ protections: next.map(({ controlId, main }) => ({ controlId, key: main })) })}
        />
        {isOnlyPromised(plan.protections) && <p class="open-question">{text.risks.onlyPromise}</p>}
      </fieldset>
      <DayField label={text.risks.until} value={plan.dueBy} problem={wordOf('dueBy')} onChange={(dueBy) => onChange({ dueBy })} />
      <Remains {...props} />
    </>
  );
}

function Accept({ plan: { acceptance, reason }, method, level, alone, deciderName, problems, wordOf, onChange }: PartProps) {
  const words = text.risks;
  const set = (change: Partial<Plan['acceptance']>) => onChange({ acceptance: { ...acceptance, ...change } });

  if (!isAboveLimit(method, level)) return <AreaField label={words.reason} value={reason} problem={wordOf('reason')} onChange={(next) => onChange({ reason: next })} />;
  if (problems.accept === 'onlyDecider') return <p class="open-question">{words.onlyDecider(deciderName)}</p>;

  return (
    <>
      <AreaField label={words.reason} placeholder={words.acceptHint} value={acceptance.reason} problem={wordOf('accept')} onChange={(next) => set({ reason: next })} />
      {alone && <AreaField label={words.aloneWhy} value={acceptance.exception} problem={wordOf('exception')} onChange={(exception) => set({ exception })} />}
      <DayField label={words.until} value={acceptance.until} problem={wordOf('until')} onChange={(until) => set({ until })} />
    </>
  );
}

/** A vendor from the list, or any other name such as an insurance company. */
function Transfer(props: PartProps) {
  const words = text.risks;
  const { plan, wordOf, onChange } = props;
  const vendors = useResource(API.vendors, VENDORS).data ?? [];

  return (
    <>
      <Picker
        label={words.transferTo}
        placeholder={words.transferHint}
        items={vendors.map(({ id, name, purpose }) => ({ id, name, detail: purpose }))}
        value={plan.to}
        problem={wordOf('to')}
        hint={plan.vendorId ? text.people.kinds.VENDOR : undefined}
        onWrite={(to) => onChange({ to, vendorId: null })}
        onChoose={({ id, name }) => onChange({ to: name, vendorId: id })}
      />
      <TextField label={words.reference} value={plan.reference} onChange={(reference) => onChange({ reference })} />
      <Remains {...props} />
    </>
  );
}

function Avoid({ plan, wordOf, onChange }: PartProps) {
  const words = text.risks;

  return (
    <>
      <AreaField label={words.avoidance} placeholder={words.avoidanceHint} value={plan.avoidance} problem={wordOf('avoidance')} onChange={(avoidance) => onChange({ avoidance })} />
      <DayField label={words.from} value={plan.dueBy} problem={wordOf('dueBy')} onChange={(dueBy) => onChange({ dueBy })} />
    </>
  );
}

function Remains({ plan: { residual }, method, problems, wordOf, onChange }: PartProps) {
  return (
    <fieldset class="after">
      <legend>{text.risks.whenFixed}</legend>
      <RatingFields method={method} value={residual} problem={wordOf('residual')} later onChange={(next) => onChange({ residual: next })} />
      {problems.residual === 'notHigher' && (
        <p class="problem" role="alert">
          {wordOf('residual')}
        </p>
      )}
    </fieldset>
  );
}
