import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { TASK_INTERVALS } from '../../constant/register.ts';
import { taskDetail, type TaskDetail } from '../../model/api.gen.ts';
import { changeTask } from '../../service/tasks.ts';
import { useLead, useIsOwner, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { formatDuration } from '../../util/moment.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { formatLoss } from '../../util/span.ts';
import { formatDay } from '../../util/time.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { FromArea } from '../area/FromArea.tsx';
import { Answer } from '../common/Answer.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { Proofs, Written } from '../common/Content.tsx';
import { Day, Moment } from '../common/Day.tsx';
import { EraseContent, erasableFile, erasableText } from '../common/EraseContent.tsx';
import { Fact, Facts, More } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { DayField, Options } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { PersonField, toInput } from '../form/PersonField.tsx';
import { HandOver } from '../person/HandOver.tsx';
import { DidItWork } from '../task/DidItWork.tsx';
import { ResultForm } from '../task/ResultForm.tsx';
import { TaskGuide } from '../task/TaskGuide.tsx';

export function TaskPage({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.tasks, id), taskDetail)}>{(detail) => <TaskContent detail={detail} />}</Answer>;
}

function TaskContent({ detail }: { readonly detail: TaskDetail }) {
  const words = text.task;
  const office = useOffice();
  const { task, template, completions } = detail;
  const mayChange = useLead();
  const own = useIsOwner(task.owner);
  const [open, setOpen] = useState(false);
  const toCheck = task.completion !== null && task.completion.checkOn !== null && task.completion.checked === null;
  // Something that is done once has no next time.
  const isOver = task.intervalMonths === null && task.completion !== null;

  return (
    <>
      <PageTop title={task.title} crumbs={[office ? [text.nav.home, pathOf('home')] : [text.nav.work, pathOf('home')]]} here={task.incident ? text.incident.corrections : words.crumb} lead={template?.purpose}>
        {task.mayComplete && !open && !isOver && (
          <button type="button" class="button button-main" onClick={() => setOpen(true)}>
            {words.record}
          </button>
        )}
      </PageTop>
      {open && (
        <Box>
          <ResultForm task={task} onClose={() => setOpen(false)} />
        </Box>
      )}
      {toCheck && task.mayComplete && <DidItWork task={task} />}
      <WaitingBox waiting={task.waiting} />
      <TaskFacts detail={detail} mayChange={mayChange} />
      {template && (
        <Section title={words.how}>
          <TaskGuide template={template} />
        </Section>
      )}
      {own && !mayChange && <HandOver kind="TASK" id={task.id} />}
      {completions.length > 0 && (
        <Section title={task.intervalMonths === null ? words.results : words.earlier}>
          <Results completions={completions} />
        </Section>
      )}
      <EraseContent contents={completions.flatMap(({ result, proofs }) => [...erasableText(words.result, result), ...proofs.flatMap(({ file }) => erasableFile(file))])} />
      {mayChange && !task.closed && !isOver && (
        <More title={words.close}>
          <InlineForm initial={null} action={words.close} needsReason={() => true} onSave={(_none, reason) => changeTask(task, { closed: true, reason })} onClose={() => {}}>
            {() => <p class="dim">{words.closeText}</p>}
          </InlineForm>
        </More>
      )}
    </>
  );
}

function TaskFacts({ detail, mayChange }: { readonly detail: TaskDetail; readonly mayChange: boolean }) {
  const words = text.task;
  const { task } = detail;
  const today = toDay(Date.now());
  const { intervalMonths: months } = task;

  return (
    <Facts>
      <Fact
        name={words.owner}
        edit={
          mayChange &&
          ((close) => (
            <InlineForm initial={toInput(task.ownOwner)} check={({ name }) => (name.trim() ? undefined : text.problem.required)} onSave={(owner) => changeTask(task, { owner })} onClose={close}>
              {(owner, set, problem) => <PersonField label={text.owner.who} value={owner} problem={problem} onChange={set} />}
            </InlineForm>
          ))
        }
      >
        <OwnerName owner={task.owner} asked={task.ownOwner !== null} /> {!task.ownOwner && <FromArea areaId={task.areaId} />}
      </Fact>
      {months === null ? (
        task.incident && (
          <Fact name={text.correction.of}>
            <Link to={pathOf('incidents', { id: task.incident.id })}>{task.incident.name}</Link>
          </Fact>
        )
      ) : (
        <Fact
          name={words.every}
          edit={
            mayChange &&
            ((close) => (
              <InlineForm initial={months} needsReason={(next) => next > months} onSave={(intervalMonths, reason) => changeTask(task, { intervalMonths, reason })} onClose={close}>
                {(interval, set) => <Options label={words.every} value={interval} options={TASK_INTERVALS.map((item) => [item as number, words.intervals[item] ?? ''])} onChange={set} />}
              </InlineForm>
            ))
          }
        >
          {text.work.every(months)}
          {task.session && (
            <>
              , <Link to={pathOf('sessions', { id: task.session })}>{text.session.names[task.session] ?? task.session}</Link>
            </>
          )}
        </Fact>
      )}
      <Fact
        name={months === null ? words.due : words.next}
        edit={
          mayChange &&
          (months !== null || task.completion === null) &&
          ((close) => (
            <InlineForm initial={task.dueBy} check={(day) => (day < today ? text.problem.dateTodayOrLater : undefined)} needsReason={(day) => day > task.dueBy} onSave={(dueBy, reason) => changeTask(task, { dueBy, reason })} onClose={close}>
              {(day, set, problem) => <DayField label={words.next} value={day} problem={problem} onChange={set} />}
            </InlineForm>
          ))
        }
      >
        <span class={task.state === 'OVERDUE' ? 'problem' : undefined}>
          <Day value={task.dueBy} />
        </span>
      </Fact>
      <Fact name={words.last}>{task.completion ? <Day value={task.completion.doneAt} /> : <span class="dim">{words.never}</span>}</Fact>
    </Facts>
  );
}

function Results({ completions }: { readonly completions: TaskDetail['completions'] }) {
  return (
    <ol class="history">
      {completions.map(({ doneAt, doneBy, result, proofs, checked, restores }) => (
        <li key={doneAt}>
          <span class="dim">
            <Moment value={doneAt} />, {doneBy.name}
          </span>
          {restores.map(({ systemId, systemName, recoveryMinutes, lossMinutes }) => (
            <span key={systemId}>
              <b>{systemName}</b> {text.restore.result(formatDuration(recoveryMinutes), formatLoss(lossMinutes))}
            </span>
          ))}
          <Written content={result} />
          <Proofs proofs={proofs} />
          {checked && <span class={checked.worked ? 'dim' : 'problem'}>{(checked.worked ? text.correction.workedBy : text.correction.failedBy)(checked.checkedBy.name, formatDay(checked.checkedAt))}</span>}
        </li>
      ))}
    </ol>
  );
}
