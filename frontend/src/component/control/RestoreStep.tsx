import { useState } from 'preact/hooks';
import type { NextStep } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { OwnerName } from '../common/Avatar.tsx';
import { Link } from '../common/Link.tsx';
import { ResultForm } from '../task/ResultForm.tsx';
import { ScheduleForm } from './ScheduleForm.tsx';

/** The test that proves a recovery. Whoever does it writes the result here, next to the systems that need it. */
export function RestoreStep({ task, taskTemplate }: Pick<NextStep, 'task' | 'taskTemplate'>) {
  const words = text.restore;
  const lead = useLead();
  const [open, setOpen] = useState(false);
  const isLate = task?.state === 'OVERDUE';
  const mayStart = task ? task.mayComplete : lead;

  if (open && task) return <ResultForm key={task.revision} task={task} onClose={() => setOpen(false)} />;
  if (open && taskTemplate) return <ScheduleForm template={taskTemplate} />;

  return (
    <div class="buttons">
      {mayStart && (
        <button type="button" class="button button-main" onClick={() => setOpen(true)}>
          {task ? words.record : words.schedule}
        </button>
      )}
      {task && (
        <span class="dim">
          <Link to={pathOf('tasks', { id: task.id })}>{task.title}</Link>, <span class={isLate ? 'problem' : undefined}>{(isLate ? words.overdue : words.due)(formatDay(task.dueBy))}</span>, <OwnerName owner={task.owner} asked={task.ownOwner !== null} />
        </span>
      )}
    </div>
  );
}
