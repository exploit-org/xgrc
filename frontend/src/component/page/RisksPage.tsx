import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { riskSummary, type RiskSummary } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { useLead, useMethod } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { applyFilters, choicesOf, FEW, hasWords, type Filter } from '../../util/filters.ts';
import { TREATMENTS } from '../../util/risk-plan.ts';
import { changeRoute, pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { FilterBar } from '../common/FilterBar.tsx';
import { Folding } from '../common/Folding.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { cellOf, CountMatrix } from '../risk/CountMatrix.tsx';
import { RiskRows } from '../risk/RiskRows.tsx';
import { ownerChoice } from '../../util/owner.ts';

const RISKS = array(riskSummary);
const STATES = ['TO_DECIDE', 'BEING_FIXED', 'ACCEPTED', 'FINE'] as const;
const GROUPINGS = ['state', 'system', 'owner'] as const;
type Grouping = (typeof GROUPINGS)[number];
/** With more groups than this a person first picks one. */
const MOST_OPEN = 4;

export function RisksPage({ route }: { readonly route: Route }) {
  const words = text.risks;
  const lead = useLead();

  return (
    <>
      <PageTop title={words.title}>
        <Link class="button" to={pathOf('method')}>
          {words.method}
        </Link>
        {lead && (
          <Link class="button" to={pathOf('new', { id: 'risk' })}>
            {words.add}
          </Link>
        )}
      </PageTop>
      <Answer state={useResource(API.risks, RISKS)}>
        {(risks) => {
          if (risks.length === 0) return <p class="empty">{words.empty}</p>;

          return risks.length > FEW ? <ManyRisks risks={risks} route={route} /> : <FewRisks risks={risks} />;
        }}
      </Answer>
    </>
  );
}

function FewRisks({ risks }: { readonly risks: readonly RiskSummary[] }) {
  return (
    <>
      {groupsBy('state', risks).map(({ id, name, own }) => (
        <Section key={id} title={name} count={own.length}>
          <RiskRows risks={own} label={name} />
        </Section>
      ))}
    </>
  );
}

function filtersOf(risks: readonly RiskSummary[]): readonly Filter<RiskSummary>[] {
  const words = text.risks;

  return [
    { id: 'treatment', name: words.decision, choices: TREATMENTS.map((id) => ({ id, name: words.treatments[id] })), matches: ({ treatment }, choice) => treatment === choice },
    { id: 'state', name: text.control.state, choices: [...STATES.map((id) => ({ id, name: words.groups[id] })), { id: 'OVERDUE', name: words.overdue }], matches: ({ state, overdue }, choice) => (choice === 'OVERDUE' ? overdue : state === choice) },
    { id: 'system', name: text.assets.asset.system, choices: choicesOf(risks.flatMap(({ systems }) => systems), (system) => system), matches: ({ systems }, choice) => systems.some(({ id }) => id === choice) },
    { id: 'owner', name: text.common.owner, choices: choicesOf(risks, ({ owner }) => ownerChoice(owner)), matches: ({ owner }, choice) => ownerChoice(owner).id === choice }
  ];
}

/** The matrix leads to a part of the list, and the filters make it smaller. */
function ManyRisks({ risks, route }: { readonly risks: readonly RiskSummary[]; readonly route: Route }) {
  const words = text.risks;
  const method = useMethod();
  // A phone has no room for the matrix above the list, so it opens on demand there.
  const [matrix, setMatrix] = useState(false);
  const filters = filtersOf(risks);
  const cell = route.filters['cell'] ?? '';
  const grouping = GROUPINGS.find((name) => name === route.filters['group']) ?? 'state';
  const set = (change: Readonly<Record<string, string>>) => router().replace(changeRoute(route, { filters: { ...route.filters, ...change } }));
  const found = applyFilters(risks, filters, route.filters).filter(({ title, owner, systems }) => hasWords([title, owner?.name, ...systems.map(({ name }) => name)], route.query));
  const shown = found.filter((risk) => cell === '' || cellOf(risk) === cell);
  const groups = groupsBy(grouping, shown);

  return (
    <>
      <FilterBar route={route} filters={filters} total={risks.length}>
        <button type="button" class="filter-button matrix-toggle" data-active={cell !== '' || undefined} aria-expanded={matrix} onClick={() => setMatrix(!matrix)}>
          {words.matrix}
        </button>
      </FilterBar>
      {method && <div class="matrix-place" data-open={matrix || undefined}>
        <CountMatrix method={method} risks={found} value={cell} onChange={(next) => set({ cell: next })} />
      </div>}
      <div class="list-top">
        <p class="dim" role="status">
          {shown.length < risks.length ? text.common.shown(shown.length, risks.length) : words.count(risks.length)}
        </p>
        <div class="tabs small-tabs" role="group" aria-label={words.groupBy}>
          {GROUPINGS.map((name) => (
            <button key={name} type="button" aria-pressed={grouping === name} onClick={() => set({ group: name === 'state' ? '' : name })}>
              {words.groupings[name]}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 && <p class="empty">{text.common.noMatch}</p>}
      {groups.map(({ id, name, own }) => (
        <Folding key={`${grouping}/${id}/${groups.length <= MOST_OPEN}`} title={name} count={own.length} open={groups.length <= MOST_OPEN} summary={<GroupSummary risks={own} />}>
          {() => <RiskRows risks={own} label={name} />}
        </Folding>
      ))}
    </>
  );
}

function GroupSummary({ risks }: { readonly risks: readonly RiskSummary[] }) {
  const above = risks.filter(({ position, state }) => position.aboveLimit && state !== 'ACCEPTED').length;

  return above > 0 ? <span class="problem">{text.risks.aboveCount(above)}</span> : null;
}

type Group = { readonly id: string; readonly name: string; readonly own: readonly RiskSummary[] };

/** A risk of several systems stands in the group of each of them. */
function groupsBy(grouping: Grouping, risks: readonly RiskSummary[]): readonly Group[] {
  if (grouping === 'state') return STATES.map((id) => ({ id, name: text.risks.groups[id], own: risks.filter(({ state }) => state === id) })).filter(({ own }) => own.length > 0);

  const placesOf = ({ systems, owner }: RiskSummary) => (grouping === 'system' ? systems : [ownerChoice(owner)]);
  const places = choicesOf(risks.flatMap(placesOf), (place) => place);
  const inside = new Map(places.map(({ id }): [string, RiskSummary[]] => [id, []]));

  for (const risk of risks) for (const { id } of placesOf(risk)) inside.get(id)?.push(risk);

  return places.map(({ id, name }) => ({ id, name, own: inside.get(id) ?? [] }));
}
