import { API } from '../../constant/api.ts';
import { MAX_NAME_LENGTH } from '../../constant/register.ts';
import { riskDetail, systems as systemsSchema, type Method, type NewRisk, type RiskTemplate } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { useMethod, useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { problemsOf } from '../../util/check.ts';
import { isRated, type Rating } from '../../util/rating.ts';
import { emptyPlan, problemsOfPlan, toDecision, TREATMENTS, type Plan } from '../../util/risk-plan.ts';
import { pathOf } from '../../util/route.ts';
import { useForm } from '../../util/useForm.ts';
import { useResource } from '../../util/useResource.ts';
import { PageTop } from '../common/PageTop.tsx';
import { AreaField, Options, TextField } from '../form/Fields.tsx';
import { Form } from '../form/Form.tsx';
import { ManyOf } from '../form/ManyOf.tsx';
import { PersonField } from '../form/PersonField.tsx';
import { useDecides } from './decider.ts';
import { PlanFields } from './PlanFields.tsx';
import { RatingFields } from './RatingFields.tsx';

type Answers = Pick<NewRisk, 'title' | 'systems' | 'owner' | 'description'> & { readonly level: Rating; readonly plan: Plan };

const OPEN: Rating = { likelihood: null, impact: null };

export function NewRiskForm({ template }: { readonly template: RiskTemplate | null }) {
  const words = text.newRisk;
  const method = useMethod();

  return (
    <>
      <PageTop title={template?.title ?? words.title} crumbs={[[text.risks.title, pathOf('risks')], [words.title, pathOf('new', { id: 'risk' })]]} here={template?.title ?? words.own} lead={template?.description} />
      {method && <Questions template={template} method={method} />}
    </>
  );
}

function Questions({ template, method }: { readonly template: RiskTemplate | null; readonly method: Method }) {
  const words = text.newRisk;
  const myself = useMyself();
  const today = toDay(Date.now());
  const systems = useResource(API.systems, systemsSchema).data?.systems ?? [];
  const decides = useDecides(method.decider);
  const planProblems = ({ plan, level }: Answers) => problemsOfPlan(plan, { method, level, today, decides, alone: true });
  const form = useForm<Answers>({
    name: `new-risk/${template?.id ?? ''}`,
    initial: { revision: 0, by: '', value: { title: template?.title ?? '', description: template?.description ?? '', systems: template?.systems ?? [], owner: myself, level: OPEN, plan: emptyPlan(today, template?.protections ?? []) } },
    check: (value) =>
      problemsOf({
        title: value.title.trim() === '' ? text.problem.required : value.title.length > MAX_NAME_LENGTH ? text.problem.tooLong(MAX_NAME_LENGTH) : undefined,
        description: value.description.trim() === '' ? text.problem.required : undefined,
        systems: value.systems.length === 0 ? text.problem.choose : undefined,
        level: isRated(value.level) ? undefined : text.problem.choose,
        plan: Object.keys(planProblems(value)).length > 0 ? text.problem.required : undefined,
        owner: !value.owner?.name.trim() ? text.problem.required : undefined
      }),
    save: async ({ level, plan, title, description, ...answers }) => {
      if (!isRated(level)) return;

      const rated = { likelihood: level.likelihood, impact: level.impact };
      const risk = await recordAtOnce('POST', API.risks, riskDetail, { ...answers, ...toDecision(plan, rated, method), template: template?.id ?? null, title: title.trim(), description: description.trim(), level: rated, statements: [], money: null });

      openPage('risks', { id: risk.summary.id });
    },
    onCancel: () => openPage('risks')
  });
  const { value, problems, set } = form;
  const found = planProblems(value);

  return (
    <Form form={form} action={words.save}>
      {!template && <TextField label={words.what} placeholder={words.whatHint} value={value.title} problem={problems.title} onChange={(title) => set({ title })} />}
      {!template && <AreaField label={words.how} placeholder={words.howHint} value={value.description} problem={problems.description} onChange={(description) => set({ description })} />}
      <ManyOf label={words.where} items={systems.map(({ id, name }) => ({ id, name }))} value={value.systems} problem={problems.systems} onChange={(chosen) => set({ systems: chosen })} />
      <RatingFields method={method} value={value.level} problem={problems.level} onChange={(level) => set({ level })} />
      <Options label={words.treatment} value={value.plan.treatment} options={TREATMENTS.map((item) => [item, text.risks.treatments[item]])} onChange={(treatment) => set(({ plan }) => ({ plan: { ...plan, treatment } }))} />
      <PlanFields plan={value.plan} method={method} level={value.level} alone deciderName={method.decider?.name ?? ''} problems={problems.plan || found.accept === 'onlyDecider' ? found : {}} onChange={(change) => set(({ plan }) => ({ plan: { ...plan, ...change } }))} />
      <PersonField label={text.owner.who} value={value.owner} problem={problems.owner} onChange={(owner) => set({ owner })} />
    </Form>
  );
}
