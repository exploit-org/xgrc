import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import { incidentPage, incidentRules, namedLink, type IncidentCounts, type IncidentPage as PageOfIncidents } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { openPage } from '../../service/pages.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import type { Filter } from '../../util/filters.ts';
import type { IncidentState } from '../../util/incident.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { usePaged } from '../../util/usePaged.ts';
import { useResource } from '../../util/useResource.ts';
import { FilterBar } from '../common/FilterBar.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { Tabs } from '../common/Tabs.tsx';
import { IncidentLines } from '../incident/IncidentLines.tsx';
import { Numbers } from '../incident/Numbers.tsx';
import { RulesTab } from '../incident/RulesTab.tsx';
import { Statements } from '../incident/Statements.tsx';

const SYSTEMS = array(namedLink);
const TABS = ['incidents', 'dismissed', 'rules'] as const;
const STATES: readonly IncidentState[] = ['REPORTED', 'OPEN', 'RECOVERED', 'CLOSED'];
const DISMISSED: IncidentState = 'DISMISSED';
const FIRST = 25;

/** Everybody sees their own reports here. People with a role see all, and how the company deals with them. */
export function IncidentsPage({ route }: { readonly route: Route }) {
  const words = text.incidents;
  const office = useOffice();
  const tabs = TABS.filter((name) => office || name !== 'rules');
  const chosen = tabs.find((name) => name === route.tab) ?? 'incidents';

  return (
    <>
      <PageTop title={words.title}>
        <Link class="button" to={pathOf('incidents', { id: 'report' })}>
          {words.report}
        </Link>
      </PageTop>
      <Tabs tabs={tabs.map((id) => ({ id, name: words.tabs[id] }))} value={chosen} label={words.title} onChange={(id) => openPage('incidents', { tab: id === 'incidents' ? '' : id })} />
      {chosen === 'rules' ? <RulesTab /> : <IncidentList key={chosen} route={route} dismissed={chosen === 'dismissed'} />}
    </>
  );
}

/** The server searches and filters, because a large company has years of incidents. */
function useFilters(): readonly Filter<never>[] {
  const words = text.incidents;
  const office = useOffice();
  const levels = useResource(office ? API.incidentRules : null, incidentRules).data?.severities ?? [];
  const systems = useResource(API.incidentSystems, SYSTEMS).data ?? [];
  const matches = () => true;

  return [
    { id: 'state', name: words.state, choices: STATES.map((id) => ({ id, name: words.states[id] })), matches },
    { id: 'severity', name: words.level, choices: levels.map(({ id, name }) => ({ id, name })), matches },
    { id: 'systemId', name: words.system, choices: systems, matches }
  ];
}

function IncidentList({ route, dismissed }: { readonly route: Route; readonly dismissed: boolean }) {
  const words = text.incidents;
  const filters = useFilters().filter(({ id }) => !dismissed || id === 'systemId');
  const chosen = Object.entries(route.filters).filter(([id, value]) => value !== '' && filters.some((filter) => filter.id === id));
  const query = { ...Object.fromEntries(chosen), ...(route.query && { q: route.query }), ...(dismissed && { state: DISMISSED }) };
  const { data: page, more, failed } = usePaged(API.incidents, query, incidentPage, FIRST);

  if (failed) return <p class="empty">{text.failure.stale}</p>;
  if (!page) return null;

  const all = totalOf(page.counts, dismissed);
  const isFiltered = chosen.length > 0 || route.query !== '';

  return (
    <>
      <FilterBar route={route} filters={filters} total={all} />
      <Found page={page} all={all} empty={isFiltered ? text.common.noMatch : dismissed ? words.noneDismissed : words.none}>
        {more && (
          <button type="button" class="link more" onClick={more}>
            {text.common.showAll(page.total - page.incidents.length)}
          </button>
        )}
      </Found>
      {!dismissed && page.numbers && <Numbers numbers={page.numbers} />}
      {!dismissed && page.recordsSince && <Statements since={page.recordsSince} />}
    </>
  );
}

type FoundProps = { readonly page: PageOfIncidents; readonly all: number; readonly empty: string; readonly children: ComponentChildren };

function Found({ page: { total, incidents }, all, empty, children }: FoundProps) {
  if (total === 0) return <p class="empty">{empty}</p>;

  return (
    <>
      {all > FIRST && (
        <p class="dim" role="status">
          {total < all ? text.common.shown(total, all) : text.incidents.count(all)}
        </p>
      )}
      <IncidentLines incidents={incidents} label={text.incidents.title} short={incidents.every(({ dismissal, state }) => dismissal !== null || state === DISMISSED)} />
      {children}
    </>
  );
}

function totalOf({ dismissed, reported, open, recovered, closed }: IncidentCounts, onlyDismissed: boolean): number {
  return onlyDismissed ? dismissed : reported + open + recovered + closed;
}
