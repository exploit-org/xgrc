import { API } from '../../constant/api.ts';
import { task as taskSchema, taskTemplate } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { firstDay, sessionsOf, worstState } from '../../util/session.ts';
import { formatDay } from '../../util/time.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { TASK_COLORS, TaskLines } from './TaskLines.tsx';

const TASKS = array(taskSchema);
const TEMPLATES = array(taskTemplate);

/** Everything that repeats, as the meetings of a year. */
export function SessionLines() {
  const words = text.session;
  const templates = useResource(API.taskTemplates, TEMPLATES);
  const tasks = useResource(API.tasks, TASKS);

  return (
    <Answer state={templates}>
      {(all) => (
        <Answer state={tasks}>
          {(planned) => {
            const others = planned.filter(({ session, closed }) => session === null && !closed);

            return (
              <>
                <Lines label={words.tab}>
                  {sessionsOf(all, planned).map(({ id, tasks: own, missing }) => {
                    const day = firstDay(own);
                    const state = worstState(own);

                    return (
                      <Line
                        key={id}
                        name={`session/${id}`}
                        to={pathOf('sessions', { id })}
                        start={<Mark color={state ? TASK_COLORS[state] : 'none'} />}
                        title={words.names[id] ?? id}
                        detail={[words.tasks(own.length + missing.length), missing.length > 0 && own.length > 0 && words.open(missing.length)].filter(Boolean).join(', ')}
                        end={day ? formatDay(day) : words.notPlanned}
                      />
                    );
                  })}
                </Lines>
                {others.length > 0 && (
                  <Section title={text.home.upcoming}>
                    <TaskLines tasks={others} label={text.home.upcoming} />
                  </Section>
                )}
              </>
            );
          }}
        </Answer>
      )}
    </Answer>
  );
}
