import { API } from '../../constant/api.ts';
import { myWork, task as taskSchema, taskDetail, taskTemplate, type OwnerInput, type Task, type TaskTemplate } from '../../model/api.gen.ts';
import { api, cache, record } from '../../service/application.ts';
import { say } from '../../service/toast.ts';
import { useLead, useOffice, useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { addMonths, toDay } from '../../util/calendar.ts';
import { problemsOf } from '../../util/check.ts';
import { itemPath } from '../../util/path.ts';
import { hasProof, NOTHING_ATTACHED, toProofs, type Attached } from '../../util/proof.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { sessionsOf } from '../../util/session.ts';
import { useForm } from '../../util/useForm.ts';
import { useResource } from '../../util/useResource.ts';
import { openPage } from '../../service/pages.ts';
import { Answer } from '../common/Answer.tsx';
import { More } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { State } from '../common/Square.tsx';
import { AreaField, DayField } from '../form/Fields.tsx';
import { Form } from '../form/Form.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ProofsField } from '../form/ProofsField.tsx';
import { PersonField } from '../form/PersonField.tsx';
import { TaskGuide } from '../task/TaskGuide.tsx';
import { TASK_COLORS } from '../task/TaskLines.tsx';

const TASKS = array(taskSchema);
const TEMPLATES = array(taskTemplate);

/** Everything of one meeting. An owner sees only their own part of it. */
export function SessionPage({ id }: { readonly id: string }) {
  const office = useOffice();
  const all = useResource(office ? API.tasks : null, TASKS);
  const own = useResource(office ? null : API.myWork, myWork);
  const templates = useResource(office ? API.taskTemplates : null, TEMPLATES).data ?? [];
  const title = text.session.names[id] ?? id;

  if (!office) return <Answer state={own}>{({ tasks }) => <Session title={title} tasks={tasks.filter(({ session }) => session === id)} templates={[]} missing={[]} />}</Answer>;

  return (
    <Answer state={all}>
      {(tasks) => {
        const session = sessionsOf(templates, tasks).find((item) => item.id === id);

        return <Session title={title} tasks={session?.tasks ?? []} templates={templates} missing={session?.missing ?? []} />;
      }}
    </Answer>
  );
}

type SessionProps = { readonly title: string; readonly tasks: readonly Task[]; readonly templates: readonly TaskTemplate[]; readonly missing: readonly TaskTemplate[] };

function Session({ title, tasks, templates, missing }: SessionProps) {
  const words = text.session;
  const lead = useLead();
  const office = useOffice();
  const months = tasks[0]?.intervalMonths ?? missing[0]?.intervalMonths ?? 0;
  const back = office ? ([text.controls.title, pathOf('controls', { tab: 'tasks' })] as const) : ([text.nav.work, pathOf('home')] as const);
  const open = tasks.filter(({ mayComplete }) => mayComplete);

  return (
    <>
      <PageTop title={title} crumbs={[back]} here={text.task.session} lead={months > 0 ? words.lead(tasks.length + missing.length, text.work.every(months)) : undefined} />
      {missing.length > 0 && (
        <Box tone="ask">
          <p>{words.planText(missing.length)}</p>
          <ul class="bullets">
            {missing.map((template) => (
              <li key={template.topic}>{template.title}</li>
            ))}
          </ul>
          {lead && <PlanForm missing={missing} />}
        </Box>
      )}
      {open.length > 0 && (
        <Section title={words.write}>
          <ResultsForm key={open.map(({ id, revision }) => `${id}/${revision}`).join()} name={title} tasks={open} templates={templates} />
        </Section>
      )}
    </>
  );
}

function PlanForm({ missing }: { readonly missing: readonly TaskTemplate[] }) {
  const myself = useMyself();
  const today = toDay(Date.now());
  const initial: { readonly owner: OwnerInput; readonly dueBy: string } = { owner: myself, dueBy: addMonths(today, 1) };
  const save = async ({ owner, dueBy }: typeof initial) => {
    // One after another: when one fails, everything before it is planned and the rest is still in the list.
    for (const { topic, title, intervalMonths } of missing) await record('POST', API.tasks, taskDetail, { topic, title, owner, intervalMonths, dueBy });
  };

  return (
    <InlineForm initial={initial} action={text.session.planAll(missing.length)} check={({ owner, dueBy }) => (owner.name.trim() === '' ? text.problem.required : dueBy < today ? text.problem.dateTodayOrLater : undefined)} onSave={save} onClose={() => openPage('controls', { tab: 'tasks' })}>
      {(value, set, problem) => (
        <div class="field-grid">
          <PersonField label={text.owner.who} value={value.owner} problem={value.owner.name.trim() === '' ? problem : undefined} onChange={(owner) => set({ ...value, owner })} />
          <DayField label={text.task.first} value={value.dueBy} problem={value.owner.name.trim() === '' ? undefined : problem} onChange={(dueBy) => set({ ...value, dueBy })} />
        </div>
      )}
    </InlineForm>
  );
}

type Result = { readonly result: string; readonly attached: Attached };
type Results = { readonly results: Readonly<Record<string, Result>>; readonly nextBy: string };

const EMPTY: Result = { result: '', attached: NOTHING_ATTACHED };

/** All results of a meeting at once. What nobody has filled in stays open. */
function ResultsForm({ name, tasks, templates }: { readonly name: string; readonly tasks: readonly Task[]; readonly templates: readonly TaskTemplate[] }) {
  const words = text.task;
  const today = toDay(Date.now());
  const latest = addMonths(today, Math.min(...tasks.flatMap(({ intervalMonths }) => intervalMonths ?? [])));
  const isFilled = ({ result, attached }: Result) => result.trim() !== '' || hasProof(attached);
  const isComplete = ({ result, attached }: Result) => result.trim() !== '' && hasProof(attached);
  const form = useForm<Results>({
    name: `session/${name}`,
    initial: { revision: 0, by: '', value: { results: {}, nextBy: latest } },
    check: ({ results, nextBy }) => {
      const filled = Object.values(results).filter(isFilled);

      return problemsOf({
        results: filled.length === 0 ? text.session.nothing : filled.every(isComplete) ? undefined : text.problem.required,
        nextBy: nextBy <= today ? text.problem.dateFuture : nextBy > latest ? words.tooLate : undefined
      });
    },
    save: async ({ results, nextBy }) => {
      const done = tasks.filter(({ id }) => isComplete(results[id] ?? EMPTY));

      let open = results;

      try {
        // A result that is saved leaves the form, so a second try after a failure does not save it twice.
        for (const task of done) {
          const { [task.id]: own = EMPTY, ...rest } = open;
          const { result, attached } = own;

          // Without a new state of the pages in between, because the form would start again.
          await api.change('POST', itemPath(API.tasks, task.id, 'completions'), taskDetail, { revision: task.revision, result: result.trim(), proofs: toProofs(attached), nextBy, checkOn: null, restores: [] });
          open = rest;
          form.set({ results: rest });
        }
      } finally {
        cache.changed();
      }

      say(text.session.saved(done.length));
    },
    onCancel: () => window.history.back()
  });
  const { value, problems, set } = form;
  const count = Object.values(value.results).filter(isComplete).length;
  const change = (id: string, part: Partial<Result>) => set(({ results }) => ({ results: { ...results, [id]: { ...(results[id] ?? EMPTY), ...part } } }));

  return (
    <Form form={form} action={text.session.save(count)}>
      {tasks.map((task) => {
        const own = value.results[task.id] ?? EMPTY;
        const template = templates.find(({ topic }) => topic === task.topic);
        const problem = isFilled(own) ? problems.results : undefined;

        return (
          <section key={task.id} class="session-task">
            <h3>
              <State color={TASK_COLORS[task.state]}>
                <Link class="group-name" to={pathOf('tasks', { id: task.id })}>
                  {task.title}
                </Link>
              </State>
            </h3>
            {template && (
              <More title={words.how}>
                <TaskGuide template={template} />
              </More>
            )}
            <AreaField label={words.result} value={own.result} problem={own.result.trim() === '' ? problem : undefined} onChange={(result) => change(task.id, { result })} />
            <ProofsField label={words.where} value={own.attached} problem={problem && !hasProof(own.attached) ? text.file.needed : undefined} onChange={(attached) => change(task.id, { attached })} />
          </section>
        );
      })}
      {problems.results === text.session.nothing && (
        <p class="problem" role="alert">
          {problems.results}
        </p>
      )}
      <DayField label={words.nextBy} value={value.nextBy} problem={problems.nextBy} onChange={(nextBy) => set({ nextBy })} />
    </Form>
  );
}
