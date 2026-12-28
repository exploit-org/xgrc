import { API } from '../../constant/api.ts';
import { area as areaSchema, controlSummary, framework, type Area, type ControlSummary, type Framework } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { text } from '../../text/text.ts';
import { applyFilters, choicesOf, hasWords, type Filter } from '../../util/filters.ts';
import { changeRoute, pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { byUrgency, COLOR_OF } from '../../util/square.ts';
import { useResource } from '../../util/useResource.ts';
import { ControlLines } from '../control/ControlLines.tsx';
import { Answer } from '../common/Answer.tsx';
import { Avatar } from '../common/Avatar.tsx';
import { FilterBar } from '../common/FilterBar.tsx';
import { Folding } from '../common/Folding.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { Tabs } from '../common/Tabs.tsx';
import { SessionLines } from '../task/SessionLines.tsx';
import { DueDaysPage } from './DueDaysPage.tsx';

const CONTROLS = array(controlSummary);
const FRAMEWORKS = array(framework);
const AREAS = array(areaSchema);
const TABS = ['controls', 'tasks'] as const;
const STATUSES = ['BROKEN', 'STALE', 'UNKNOWN', 'PROVEN'] as const;
const PROOFS = ['MACHINE', 'PERSON', 'DOCUMENT'] as const;
const NO_OWNER = 'none';

/** The work itself, whatever framework asks for it. */
export function ControlsPage({ route }: { readonly route: Route }) {
  const words = text.controls;
  const tab = TABS.find((name) => name === route.tab) ?? 'controls';

  if (route.tab === 'due') return <DueDaysPage />;

  return (
    <>
      <PageTop title={words.title}>
        <Link class="button" to={pathOf('controls', { tab: 'due' })}>
          {text.dueDays.title}
        </Link>
      </PageTop>
      <Tabs label={words.title} value={tab} tabs={TABS.map((id) => ({ id, name: words.tabs[id] }))} onChange={(next) => router().open(changeRoute(route, { tab: next === 'controls' ? '' : next, query: '', filters: {}, peek: null }))} />
      {tab === 'tasks' ? <SessionLines /> : <Answer state={useResource(API.controls, CONTROLS)}>{(controls) => <Controls controls={controls} route={route} />}</Answer>}
    </>
  );
}

/** Whoever answers for it or does it. */
function peopleOf({ owner, doneBy }: ControlSummary) {
  return [owner, doneBy].filter((person) => person !== null);
}

function filtersOf(controls: readonly ControlSummary[], frameworks: readonly Framework[]): readonly Filter<ControlSummary>[] {
  const words = text.controls;
  const people = choicesOf(controls.flatMap(peopleOf), ({ personId, name }) => ({ id: personId ?? name, name }));

  return [
    { id: 'evidence', name: words.evidence, choices: PROOFS.map((id) => ({ id, name: text.control.proofs[id] })), matches: ({ proof }, choice) => proof === choice },
    { id: 'framework', name: words.framework, choices: frameworks.filter(({ inUse }) => inUse).map(({ id, name }) => ({ id, name })), matches: (control, choice) => control.frameworks.includes(choice) },
    {
      id: 'owner',
      name: text.common.owner,
      choices: [{ id: NO_OWNER, name: text.common.nobody }, ...people],
      matches: (control, choice) => (choice === NO_OWNER ? control.owner === null : peopleOf(control).some(({ personId, name }) => (personId ?? name) === choice))
    }
  ];
}

function Controls({ controls, route }: { readonly controls: readonly ControlSummary[]; readonly route: Route }) {
  const words = text.controls;
  const frameworks = useResource(API.frameworks, FRAMEWORKS).data ?? [];
  const filters = filtersOf(controls, frameworks);
  const found = applyFilters(controls, filters, route.filters).filter(({ title, area }) => hasWords([title, area], route.query));
  const status = STATUSES.find((name) => name === route.filters['status']) ?? null;
  const shown = found.filter((control) => status === null || control.status === status);
  const isFiltered = shown.length < controls.length;
  const areas = useResource(API.areas, AREAS).data ?? [];

  return (
    <>
      <FilterBar route={route} filters={filters} total={controls.length} />
      <div class="counts" role="group" aria-label={text.control.state}>
        {STATUSES.map((name) => (
          <button key={name} type="button" aria-pressed={status === name} onClick={() => router().replace(changeRoute(route, { filters: { ...route.filters, status: status === name ? '' : name } }))}>
            <Mark color={COLOR_OF[name]} /> {found.filter((control) => control.status === name).length} <span class="dim">{text.status[name].toLowerCase()}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 && <p class="empty">{text.common.noMatch}</p>}
      {areas.map((area) => {
        const items = shown.filter(({ areaId }) => areaId === area.id);

        return (
          items.length > 0 && (
            <Folding key={`${area.id}/${isFiltered}`} title={area.name} count={items.length} open summary={<AreaSummary controls={items} area={area} />}>
              {() => <ControlLines controls={items.toSorted(byUrgency)} label={area.name} peek noteOf={({ area: topic }) => topic} />}
            </Folding>
          )
        );
      })}
      {shown.length === 0 && controls.length === 0 && <p class="empty">{words.empty}</p>}
    </>
  );
}

/** What somebody has to do, and who answers for it. An area where everything works only has its owner. */
function AreaSummary({ controls, area: { owner } }: { readonly controls: readonly ControlSummary[]; readonly area: Area }) {
  const broken = controls.filter(({ status }) => status === 'BROKEN').length;

  return (
    <span class="area-owner">
      {broken > 0 && <span class="problem">{text.counts(0, broken, 0)}</span>}
      <Avatar name={owner?.name ?? null} silent />
      <span class="dim">{owner?.name ?? text.common.nobody}</span>
    </span>
  );
}
