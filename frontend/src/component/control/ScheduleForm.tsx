import { API } from '../../constant/api.ts';
import { TASK_INTERVALS } from '../../constant/register.ts';
import { taskDetail, type OwnerInput, type TaskTemplate } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { say } from '../../service/toast.ts';
import { useLead, useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { addMonths, toDay } from '../../util/calendar.ts';
import { DayField, Options } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { PersonField } from '../form/PersonField.tsx';
import { TaskGuide } from '../task/TaskGuide.tsx';

type Plan = { readonly owner: OwnerInput; readonly intervalMonths: number; readonly dueBy: string };

/** Who does it, how often, and when for the first time. After that the control has a person. */
export function ScheduleForm({ template }: { readonly template: TaskTemplate }) {
  const words = text.task;
  const lead = useLead();

  return (
    <>
      <p>
        <b>{text.control.notScheduled}</b>
      </p>
      {lead && <Fields key={template.topic} template={template} />}
      <details>
        <summary>{words.how}</summary>
        <TaskGuide template={template} />
      </details>
    </>
  );
}

function Fields({ template: { topic, title, intervalMonths: usual } }: { readonly template: TaskTemplate }) {
  const words = text.task;
  const today = toDay(Date.now());
  const initial: Plan = { owner: useMyself(), intervalMonths: usual, dueBy: addMonths(today, 1) };

  async function save({ owner, intervalMonths, dueBy }: Plan) {
    await recordAtOnce('POST', API.tasks, taskDetail, { topic, title, owner, intervalMonths, dueBy });
    say(words.scheduled);
  }

  return (
    <InlineForm initial={initial} action={words.plan} check={({ owner, dueBy }) => (owner.name.trim() === '' ? text.problem.required : dueBy < today ? text.problem.dateTodayOrLater : undefined)} onSave={save}>
      {(value, set, problem) => (
        <>
          <PersonField label={words.owner} value={value.owner} problem={value.owner.name.trim() === '' ? problem : undefined} onChange={(owner) => set({ ...value, owner })} />
          <Options label={words.every} value={value.intervalMonths} options={TASK_INTERVALS.map((months) => [months as number, words.intervals[months] ?? ''])} onChange={(intervalMonths) => set({ ...value, intervalMonths })} />
          <DayField label={words.first} value={value.dueBy} problem={value.owner.name.trim() === '' ? undefined : problem} onChange={(dueBy) => set({ ...value, dueBy })} />
        </>
      )}
    </InlineForm>
  );
}
