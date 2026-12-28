import { API } from '../../constant/api.ts';
import { requirementSummary, scope, type Framework, type RequirementSummary } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { text } from '../../text/text.ts';
import { applyFilters, hasWords, type Filter } from '../../util/filters.ts';
import { itemPath } from '../../util/path.ts';
import { changeRoute } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { COLOR_OF } from '../../util/square.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { FilterBar } from '../common/FilterBar.tsx';
import { Folding } from '../common/Folding.tsx';
import { Mark } from '../common/Square.tsx';
import { RequirementLines } from './RequirementLines.tsx';

const REQUIREMENTS = array(requirementSummary);
const STATUSES = ['BROKEN', 'STALE', 'UNKNOWN', 'PROVEN', 'NOT_APPLICABLE'] as const;
const PROOFS = ['MACHINE', 'PERSON', 'DOCUMENT'] as const;
/** A framework with more requirements starts closed, so its sections fit on one screen. */
const MOST_OPEN = 40;

const FILTERS: readonly Filter<RequirementSummary>[] = [
  {
    id: 'evidence',
    name: text.controls.evidence,
    choices: [...PROOFS.map((id) => ({ id, name: text.control.proofs[id] })), { id: 'none', name: text.requirement.noControls }],
    matches: ({ proof }, choice) => (proof ?? 'none') === choice
  }
];

/** What the framework asks for, in its own sections. Sections outside of the scope are left out. */
export function Requirements({ framework: { id }, route }: { readonly framework: Framework; readonly route: Route }) {
  const chosen = useResource(itemPath(API.scopes, id), scope).data?.sections;
  const isChosen = ({ section }: RequirementSummary) => !chosen || chosen.some((item) => item.chosen && item.title === section);

  return <Answer state={useResource(itemPath(API.requirements, id), REQUIREMENTS)}>{(all) => <Sections id={id} requirements={all.filter(isChosen)} route={route} />}</Answer>;
}

type SectionsProps = { readonly id: string; readonly requirements: readonly RequirementSummary[]; readonly route: Route };

function Sections({ id, requirements, route }: SectionsProps) {
  const found = applyFilters(requirements, FILTERS, route.filters).filter((item) => hasWords([item.id, item.summary], route.query));
  const status = STATUSES.find((name) => name === route.filters['status']) ?? null;
  const shown = found.filter((item) => status === null || item.status === status);
  const isFiltered = shown.length < requirements.length;
  const isOpen = isFiltered || requirements.length <= MOST_OPEN;

  return (
    <>
      <FilterBar route={route} filters={FILTERS} total={requirements.length} />
        <div class="counts" role="group" aria-label={text.control.state}>
          {STATUSES.filter((name) => status === name || found.some((item) => item.status === name)).map((name) => (
            <button key={name} type="button" aria-pressed={status === name} onClick={() => router().replace(changeRoute(route, { filters: { ...route.filters, status: status === name ? '' : name } }))}>
              <Mark color={COLOR_OF[name]} /> {found.filter((item) => item.status === name).length} <span class="dim">{name === 'NOT_APPLICABLE' ? text.requirement.excludedCount : text.status[name].toLowerCase()}</span>
            </button>
          ))}
        </div>
      {shown.length === 0 && <p class="empty">{text.common.noMatch}</p>}
      {[...Map.groupBy(shown, ({ section }) => section)].map(([section, items]) => (
        <Folding key={`${section}/${isOpen}`} title={section} count={items.length} open={isOpen} summary={<SectionSummary requirements={items} />}>
          {() => <RequirementLines frameworkId={id} requirements={items} label={section} />}
        </Folding>
      ))}
    </>
  );
}

function SectionSummary({ requirements }: { readonly requirements: readonly RequirementSummary[] }) {
  const count = (...statuses: readonly RequirementSummary['status'][]) => requirements.filter(({ status }) => statuses.includes(status)).length;
  const broken = count('BROKEN');

  return <span class={broken > 0 ? 'problem' : 'dim'}>{text.counts(broken > 0 ? 0 : count('PROVEN'), broken, broken > 0 ? 0 : count('STALE', 'UNKNOWN'))}</span>;
}
