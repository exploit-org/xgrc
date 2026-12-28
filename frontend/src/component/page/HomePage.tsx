import { API } from '../../constant/api.ts';
import { home, myWork, source, type Home, type WorkItem } from '../../model/api.gen.ts';
import { useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { daysUntil } from '../../util/calendar.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { countAll } from '../../util/square.ts';
import { formatDay } from '../../util/time.ts';
import { useResource } from '../../util/useResource.ts';
import { IgnoredRole } from '../access/IgnoredRole.tsx';
import { Answer } from '../common/Answer.tsx';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { Choices } from '../source/Choices.tsx';
import { OwnTasks } from '../task/TaskLines.tsx';
import { TodoLines } from '../work/WorkLines.tsx';
import { WorkView } from '../work/WorkView.tsx';

const SOURCES = array(source);
const MOST_AUDITS = 3;
const DAYS_OF_MONTH = 30;
/** Closer than this, a person counts days. */
const COUNT_DAYS_UNTIL = 60;
/** An incident does not wait until the first source is there. */
const URGENT: readonly WorkItem['kind'][] = ['CLOCK', 'REPORT', 'INCIDENT'];

export function HomePage() {
  const { roles } = useUser();

  if (roles.includes('AUDITOR')) return <AuditorHome />;

  return roles.includes('LEAD') && roles.includes('ADMINISTRATOR') ? <NewCompany /> : <Office />;
}

/** Before the first source there is nothing else to show. */
function NewCompany() {
  return <Answer state={useResource(API.sources, SOURCES)}>{(sources) => (sources.length === 0 ? <FirstStart /> : <Office />)}</Answer>;
}

function FirstStart() {
  const urgent = useResource(API.home, home).data?.work.todo.filter(({ kind }) => URGENT.includes(kind)) ?? [];

  return (
    <>
      {urgent.length > 0 && <TodoLines items={urgent} label={text.home.next} />}
      <Choices />
    </>
  );
}

/** For the people who run security and decide. */
function Office() {
  return (
    <>
      <PageTop title={text.home.title} />
      <IgnoredRole />
      <Answer state={useResource(API.home, home)}>
        {({ work, controls, audits }) => (
          <WorkView work={work} beside={<Link to={pathOf('controls')}>{text.owners.allWorking(controls.works, countAll(controls) + controls.nothing)}</Link>}>
            <Audits audits={audits} />
          </WorkView>
        )}
      </Answer>
    </>
  );
}

/** Periods that end one after another. The first ones are enough here, and the page of the frameworks has them all. */
function Audits({ audits }: { readonly audits: Home['audits'] }) {
  const words = text.home;
  const timeTo = (day: string) => {
    const left = daysUntil(day, Date.now());

    return left < COUNT_DAYS_UNTIL ? words.days(left) : words.months(Math.round(left / DAYS_OF_MONTH));
  };

  if (audits.length === 0) return null;

  return (
    <ul class="plain audits">
      {audits.slice(0, MOST_AUDITS).map(({ frameworkId, name, to }) => (
        <li key={frameworkId}>
          <Link to={pathOf('frameworks', { id: frameworkId })}>{name}</Link> <span class="dim">{to && timeTo(to)}</span>
        </li>
      ))}
      {audits.length > MOST_AUDITS && (
        <li>
          <Link class="link quiet" to={pathOf('frameworks')}>
            {text.common.more(audits.length - MOST_AUDITS)}
          </Link>
        </li>
      )}
    </ul>
  );
}

/** An auditor reads. The page says until when, and where people of this trade begin. */
function AuditorHome() {
  const words = text.access.auditorHome;
  const { accessUntil } = useUser();
  const tasks = useResource(API.myWork, myWork).data?.tasks ?? [];
  const places = [
    [text.controls.title, pathOf('controls'), 'check'],
    [text.access.own, pathOf('people', { tab: 'access' }), 'second'],
    [text.frameworks.title, pathOf('frameworks'), 'document']
  ] as const;

  return (
    <>
      <PageTop title={text.home.title} lead={accessUntil && words.until(formatDay(accessUntil))} />
      {tasks.length > 0 && (
        <Section title={words.tasks}>
          <OwnTasks tasks={tasks} label={words.tasks} />
        </Section>
      )}
      <Lines label={text.home.title}>
        {places.map(([title, path, icon]) => (
          <Line key={path} name={path} to={path} start={<Icon name={icon} />} title={title} />
        ))}
      </Lines>
    </>
  );
}
