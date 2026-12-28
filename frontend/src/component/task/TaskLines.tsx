import type { Task } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { firstDay, worstState } from '../../util/session.ts';
import type { SquareColor } from '../../util/square.ts';
import { formatDay } from '../../util/time.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Mark } from '../common/Square.tsx';

export const TASK_COLORS: Readonly<Record<Task['state'], SquareColor>> = { PLANNED: 'none', DONE: 'ok', DUE_SOON: 'wait', OVERDUE: 'bad', TO_CHECK: 'wait', CLOSED: 'empty' };

type TaskLinesProps = { readonly tasks: readonly Task[]; readonly label: string; readonly own?: boolean; /** On the page of an incident nobody needs its name once more. */ readonly inside?: boolean };

export function TaskLines({ tasks, label, own = false, inside = false }: TaskLinesProps) {
  return (
    <Lines label={label}>
      {tasks
        .toSorted((a, b) => a.dueBy.localeCompare(b.dueBy))
        .map((task) => (
          <Line
            key={task.id}
            name={`task/${task.id}`}
            to={pathOf('tasks', { id: task.id })}
            start={<Mark color={TASK_COLORS[task.state]} />}
            title={task.title}
            detail={describe(task, inside)}
            end={
              <>
                {formatDay(task.dueBy)}
                {!own && <OwnerPicture owner={task.owner} asked={task.ownOwner !== null} />}
              </>
            }
          />
        ))}
    </Lines>
  );
}

function describe({ state, incident, intervalMonths }: Task, inside: boolean): string | undefined {
  if (state === 'TO_CHECK') return text.correction.worked;
  if (incident) return inside ? undefined : incident.name;

  return text.work.every(intervalMonths);
}

/** Things for one meeting become one line, so six of them do not look like six appointments. */
export function OwnTasks({ tasks, label }: { readonly tasks: readonly Task[]; readonly label: string }) {
  const groups = [...Map.groupBy(tasks, ({ session }) => session)];
  const meetings = groups.flatMap(([session, items]) => (session !== null && items.length > 1 ? [{ session, items }] : []));
  const single = groups.filter(([session, items]) => session === null || items.length === 1).flatMap(([, items]) => items);

  return (
    <>
      {meetings.length > 0 && (
        <Lines label={label}>
          {meetings.map(({ session, items }) => (
            <Line
              key={session}
              name={`session/${session}`}
              to={pathOf('sessions', { id: session })}
              start={<Mark color={TASK_COLORS[worstState(items) ?? 'PLANNED']} />}
              title={text.session.names[session] ?? session}
              detail={text.session.tasks(items.length)}
              end={formatDay(firstDay(items) ?? '')}
            />
          ))}
        </Lines>
      )}
      <TaskLines tasks={single} label={label} own />
    </>
  );
}
