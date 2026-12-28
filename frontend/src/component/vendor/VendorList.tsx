import type { VendorSummary } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { text } from '../../text/text.ts';
import { applyFilters, choicesOf, hasWords, type Filter } from '../../util/filters.ts';
import { FilterBar } from '../common/FilterBar.tsx';
import { useFold } from '../common/Lines.tsx';
import { useLevelName } from '../common/Names.tsx';
import { VendorLines } from './VendorLines.tsx';
import { ownerChoice } from '../../util/owner.ts';

const LEVELS = ['CRITICAL', 'IMPORTANT', 'BASIC'] as const;
const FOLD = { most: 60, first: 50 };

const needsWork = ({ needs }: VendorSummary) => needs.some(({ status }) => status === 'BROKEN' || status === 'STALE');

/** Vendors that miss something stand first. */
export function VendorList({ vendors, route }: { readonly vendors: readonly VendorSummary[]; readonly route: Route }) {
  const levelName = useLevelName();
  const filters: readonly Filter<VendorSummary>[] = [
    { id: 'importance', name: text.assets.system.importance, choices: LEVELS.map((id) => ({ id, name: levelName(id) })), matches: ({ importance }, choice) => importance === choice },
    { id: 'owner', name: text.common.owner, choices: choicesOf(vendors, ({ owner }) => ownerChoice(owner)), matches: ({ owner }, choice) => ownerChoice(owner).id === choice },
    { id: 'missing', name: text.vendors.missingFilter, choices: Object.entries(text.vendors.needs).map(([id, name]) => ({ id, name })), matches: ({ needs }, choice) => needs.some(({ kind, status }) => kind === choice && status === 'BROKEN') }
  ];
  const found = applyFilters(vendors, filters, route.filters)
    .filter(({ name, purpose }) => hasWords([name, purpose], route.query))
    .toSorted((a, b) => Number(needsWork(b)) - Number(needsWork(a)) || a.name.localeCompare(b.name));
  const { shown, more } = useFold(found, false, FOLD);

  return (
    <>
      <FilterBar route={route} filters={filters} total={vendors.length} />
      {vendors.length > 0 && found.length === 0 ? <p class="empty">{text.common.noMatch}</p> : <VendorLines vendors={shown} />}
      {more}
    </>
  );
}
