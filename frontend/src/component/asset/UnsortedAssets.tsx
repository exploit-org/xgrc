import { API } from '../../constant/api.ts';
import { assetPage, type AssetSummary } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { text } from '../../text/text.ts';
import { groupSuggestions } from '../../util/asset.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { FilterBar } from '../common/FilterBar.tsx';
import { useFold } from '../common/Lines.tsx';
import { AssetLines } from './AssetLines.tsx';
import { Suggestion } from './Suggestion.tsx';

/** Suggestions join assets, so the server sends as many as it can at once. */
const MOST = '500';

export function UnsortedAssets({ route }: { readonly route?: Route }) {
  const query = route?.query.trim() ?? '';
  const state = useResource(`${API.assets}?${new URLSearchParams({ unsorted: 'true', limit: MOST, ...(query && { q: query }) })}`, assetPage);

  return (
    <>
      {route && <FilterBar route={route} filters={[]} total={state.data?.total ?? 0} />}
      <Answer state={state}>{({ total, assets }) => <Groups assets={assets} total={total} searching={query !== ''} />}</Answer>
    </>
  );
}

function Groups({ assets, total, searching }: { readonly assets: readonly AssetSummary[]; readonly total: number; readonly searching: boolean }) {
  const { shown: groups, more } = useFold(groupSuggestions(assets));
  const others = assets.filter(({ suggestion }) => suggestion === null);

  if (assets.length === 0) return <p class="empty">{searching ? text.common.noMatch : text.assets.allSorted}</p>;

  return (
    <>
      {groups.map((group) => (
        <section key={group.key} class="group">
          <Suggestion suggestion={group.suggestion} assets={group.assets} />
          <Folded assets={group.assets} label={group.suggestion.systemName} />
        </section>
      ))}
      {more}
      {others.length > 0 && (
        <section class="group">
          <Folded assets={others} label={text.assets.unsorted} />
        </section>
      )}
      {total > assets.length && <p class="dim">{text.common.more(total - assets.length)}</p>}
    </>
  );
}

function Folded({ assets, label }: { readonly assets: readonly AssetSummary[]; readonly label: string }) {
  const { shown, more } = useFold(assets);

  return (
    <>
      <AssetLines assets={shown} label={label} peek />
      {more}
    </>
  );
}
