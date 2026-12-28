import { API } from '../../constant/api.ts';
import { taskDetail, taskTemplate, type OwnerInput, type TaskTemplate } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { addMonths, toDay } from '../../util/calendar.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { DayField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { PersonField } from '../form/PersonField.tsx';
import { TaskGuide } from '../task/TaskGuide.tsx';
import { MissingPage } from './MissingPage.tsx';

const TEMPLATES = array(taskTemplate);

export function NewTaskPage({ topic }: { readonly topic: string }) {
  return (
    <Answer state={useResource(API.taskTemplates, TEMPLATES)}>
      {(templates) => {
        const template = templates.find((item) => item.topic === topic);

        return template ? <Plan template={template} /> : <MissingPage />;
      }}
    </Answer>
  );
}

function Plan({ template }: { readonly template: TaskTemplate }) {
  const words = text.task;
  const myself = useMyself();
  const { topic, title, purpose, intervalMonths } = template;
  const today = toDay(Date.now());
  const initial: { readonly owner: OwnerInput; readonly dueBy: string } = { owner: myself, dueBy: addMonths(today, 1) };
  const save = async ({ owner, dueBy }: typeof initial) => {
    const { task } = await recordAtOnce('POST', API.tasks, taskDetail, { topic, title, owner, intervalMonths, dueBy });

    openPage('tasks', { id: task.id });
  };

  return (
    <>
      <PageTop title={title} crumbs={[[text.controls.title, pathOf('controls', { tab: 'tasks' })]]} here={words.planTitle} lead={purpose} />
      <Box>
        <InlineForm initial={initial} action={words.plan} check={({ owner, dueBy }) => (owner.name.trim() === '' ? text.problem.required : dueBy < today ? text.problem.dateTodayOrLater : undefined)} onSave={save} onClose={() => window.history.back()}>
          {(value, set, problem) => (
            <>
              <PersonField label={text.owner.who} value={value.owner} problem={value.owner.name.trim() === '' ? problem : undefined} onChange={(owner) => set({ ...value, owner })} />
              <DayField label={words.first} value={value.dueBy} problem={value.owner.name.trim() === '' ? undefined : problem} onChange={(dueBy) => set({ ...value, dueBy })} />
              <p class="hint">{text.work.every(intervalMonths)}</p>
            </>
          )}
        </InlineForm>
      </Box>
      <Section title={words.how}>
        <TaskGuide template={template} />
      </Section>
    </>
  );
}
