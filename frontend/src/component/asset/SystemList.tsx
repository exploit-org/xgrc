import type { Systems, SystemSummary } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { text } from '../../text/text.ts';
import { applyFilters, choicesOf, FEW, hasWords, type Filter } from '../../util/filters.ts';
import { MISSED } from '../../util/impact.ts';
import { FilterBar } from '../common/FilterBar.tsx';
import { useFold } from '../common/Lines.tsx';
import { useLevelName } from '../common/Names.tsx';
import { Section } from '../common/PageTop.tsx';
import { SystemRow } from '../system/SystemRow.tsx';
import { AssetList } from './AssetList.tsx';

/** Few systems start with their assets open. With more of them the page is a list. */
const MOST_OPEN = 5;
const FOLD = { most: 60, first: 50 };
const SHORTEST_SEARCH = 2;
const RECOVERY = ['unanswered', 'missed', 'untested'] as const;
const LEVELS = ['CRITICAL', 'IMPORTANT', 'BASIC', 'NOT_RATED'] as const;

export function SystemList({ systems: { systems, assets, unsorted }, route }: { readonly systems: Systems; readonly route: Route }) {
  const filters = useFilters(systems);
  const found = applyFilters(systems, filters, route.filters)
    .filter(({ name, purpose }) => hasWords([name, purpose], route.query))
    .toSorted((a, b) => LEVELS.indexOf(a.importance) - LEVELS.indexOf(b.importance) || a.name.localeCompare(b.name));
  const { shown, more } = useFold(found, false, FOLD);
  const query = route.query.trim();
  const isSearching = query.length >= SHORTEST_SEARCH;

  if (systems.length === 0 && assets === 0) return <p class="empty">{text.assets.nothingFound}</p>;

  return (
    <>
      {/* A search also finds assets, so their number decides too. */}
      <FilterBar route={route} filters={systems.length > FEW ? filters : []} total={Math.max(systems.length, assets)} placeholder={text.assets.search} />
      {found.length > 0 && (
        <ul class="systems" aria-label={text.assets.tabs.systems}>
          {shown.map((system) => (
            <SystemRow key={system.id} system={system} open={systems.length <= MOST_OPEN && !isSearching} />
          ))}
        </ul>
      )}
      {more}
      {found.length === 0 && !isSearching && <p class="empty">{systems.length === 0 ? text.assets.unsortedLeft(unsorted) : text.common.noMatch}</p>}
      {isSearching && (
        <Section title={text.assets.tabs.assets}>
          <AssetList query={{ q: query }} label={text.assets.tabs.assets} peek empty={text.common.noMatch} />
        </Section>
      )}
    </>
  );
}

function useFilters(systems: readonly SystemSummary[]): readonly Filter<SystemSummary>[] {
  const words = text.assets.filters;
  const levelName = useLevelName();
  const people = ({ owner, operator }: SystemSummary) => [owner, operator].filter((person) => person !== null);

  return [
    { id: 'importance', name: text.assets.system.importance, choices: LEVELS.map((id) => ({ id, name: id === 'NOT_RATED' ? text.assets.system.notRated : levelName(id) })), matches: ({ importance }, choice) => importance === choice },
    { id: 'owner', name: text.common.owner, choices: choicesOf(systems.flatMap(people), ({ personId, name }) => ({ id: personId ?? name, name })), matches: (system, choice) => people(system).some(({ personId, name }) => (personId ?? name) === choice) },
    { id: 'data', name: text.assets.data.dataClass, choices: choicesOf(systems.flatMap(({ data }) => data), ({ dataClass, className }) => ({ id: dataClass, name: className })), matches: ({ data }, choice) => data.some(({ dataClass }) => dataClass === choice) },
    {
      id: 'recovery',
      name: text.recovery.filter,
      choices: RECOVERY.map((id) => ({ id, name: text.recovery.filters[id] })),
      matches: ({ recoveryGaps }, choice) => recoveryGaps.some((gap) => (choice === 'missed' ? MISSED.includes(gap) : gap === (choice === 'untested' ? 'NOT_TESTED' : 'NOT_ANSWERED')))
    },
    { id: 'state', name: text.control.state, choices: [{ id: 'failing', name: words.failing }, { id: 'risk', name: words.risk }], matches: ({ failing, risksAboveLimit }, choice) => (choice === 'failing' ? failing : risksAboveLimit) > 0 }
  ];
}
