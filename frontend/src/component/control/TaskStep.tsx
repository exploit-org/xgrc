import { useState } from 'preact/hooks';
import type { Task, TaskTemplate } from '../../model/api.gen.ts';
import { changeTask } from '../../service/tasks.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { OwnerName } from '../common/Avatar.tsx';
import { Link } from '../common/Link.tsx';
import { OwnerForm } from '../form/OwnerForm.tsx';
import { ResultForm } from '../task/ResultForm.tsx';
import { TaskGuide } from '../task/TaskGuide.tsx';

/** Work that a person does. Whoever does it writes the result here, and everybody else sees who and when. */
export function TaskStep({ task, template }: { readonly task: Task; readonly template: TaskTemplate | null }) {
  const words = text.control;
  const isDue = task.state === 'OVERDUE' || task.state === 'DUE_SOON';
  const isOpen = isDue || task.completion === null;
  const [recording, setRecording] = useState(isOpen);

  return (
    <>
      <p>
        <b class={task.state === 'OVERDUE' ? 'problem' : undefined}>{(task.state === 'OVERDUE' ? words.overdueSince : words.due)(formatDay(task.dueBy))}</b>
        <span class="dim">
          , {text.work.every(task.intervalMonths).toLowerCase()}, <OwnerName owner={task.owner} asked={task.ownOwner !== null} />
        </span>
      </p>
      {task.mayComplete && recording && (
        <>
          {template && <TaskGuide template={template} />}
          <ResultForm key={task.revision} task={task} onClose={isOpen ? undefined : () => setRecording(false)} />
        </>
      )}
      <div class="buttons">
        {task.mayComplete && !recording && (
          <button type="button" class="button button-main" onClick={() => setRecording(true)}>
            {text.task.record}
          </button>
        )}
        <Reassign task={task} />
        <Link class="button" to={pathOf('tasks', { id: task.id })}>
          {words.openTask}
        </Link>
      </div>
      {!task.mayComplete && template && (
        <details>
          <summary>{text.task.how}</summary>
          <TaskGuide template={template} />
        </details>
      )}
    </>
  );
}

function Reassign({ task }: { readonly task: Task }) {
  const lead = useLead();
  const [open, setOpen] = useState(false);

  if (!lead || task.waiting) return null;
  if (open) return <OwnerForm owner={task.ownOwner} label={text.task.owner} needed onSave={(owner) => changeTask(task, { owner: owner! })} onClose={() => setOpen(false)} />;

  return (
    <button type="button" class="button" onClick={() => setOpen(true)}>
      {text.control.reassign}
    </button>
  );
}
