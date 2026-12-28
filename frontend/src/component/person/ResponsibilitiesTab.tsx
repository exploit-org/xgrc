import { API } from '../../constant/api.ts';
import { responsibility, type Responsibility } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { text } from '../../text/text.ts';
import { applyFilters, choicesOf, hasWords, type Filter } from '../../util/filters.ts';
import { changeRoute } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { FilterBar } from '../common/FilterBar.tsx';
import { ResponsibilityLines } from './ResponsibilityLines.tsx';

const RESPONSIBILITIES = array(responsibility);
const KINDS = ['AREA', 'DATA', 'SYSTEM', 'ASSET', 'CONTROL', 'RISK', 'VENDOR', 'POLICY', 'TASK'] as const;
const FOLD = { most: 60, first: 50 };
const NO_OWNER = 'none';

/** Who answers for what in the whole company, and what nobody answers for. */
export function ResponsibilitiesTab({ route }: { readonly route: Route }) {
  return <Answer state={useResource(API.responsibilities, RESPONSIBILITIES)}>{(items) => <List items={items} route={route} />}</Answer>;
}

const peopleOf = ({ owner, doneBy }: Responsibility) => [owner, doneBy].filter((person) => person !== null);

function List({ items, route }: { readonly items: readonly Responsibility[]; readonly route: Route }) {
  const words = text.people;
  const filters: readonly Filter<Responsibility>[] = [
    { id: 'kind', name: words.kind, choices: KINDS.filter((kind) => items.some((item) => item.kind === kind)).map((id) => ({ id, name: words.kinds[id] })), matches: ({ kind }, choice) => kind === choice },
    { id: 'owner', name: words.person, choices: choicesOf(items.flatMap(peopleOf), ({ personId, name }) => ({ id: personId ?? name, name })), matches: (item, choice) => peopleOf(item).some(({ personId, name }) => (personId ?? name) === choice) }
  ];
  const open = route.filters['state'] === NO_OWNER;
  const found = applyFilters(items, filters, route.filters).filter(({ name, owner, doneBy }) => hasWords([name, owner?.name, doneBy?.name], route.query));
  const orphans = found.filter(({ owner }) => owner === null);
  const shown = open ? orphans : found.toSorted((a, b) => Number(a.owner !== null) - Number(b.owner !== null) || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.name.localeCompare(b.name));
  const toggle = () => router().replace(changeRoute(route, { filters: { ...route.filters, state: open ? '' : NO_OWNER } }));

  return (
    <>
      <FilterBar route={route} filters={filters} total={items.length}>
        <button type="button" class="filter-button" aria-pressed={open} data-active={open || undefined} onClick={toggle}>
          {words.noOwner(orphans.length)}
        </button>
      </FilterBar>
      {shown.length === 0 ? <p class="empty">{text.common.noMatch}</p> : <ResponsibilityLines key={`${route.query}${JSON.stringify(route.filters)}`} items={shown} label={words.responsibilities} fold={FOLD} />}
    </>
  );
}
