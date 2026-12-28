import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { assetPage, systemDetail, systems as systemsSchema, type AssetSummary, type SystemDetail } from '../../model/api.gen.ts';
import { openPage } from '../../service/pages.ts';
import { putAssets } from '../../service/systems.ts';
import { say } from '../../service/toast.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { commonStart, isPresent } from '../../util/asset.ts';
import { shortName } from '../../util/name.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useAction } from '../../util/useAction.ts';
import { usePaged } from '../../util/usePaged.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { AssetName, sourceNames } from '../common/Names.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { Tabs } from '../common/Tabs.tsx';
import { FormFailure } from '../form/Form.tsx';
import { useWhy } from '../form/useWhy.tsx';

const FIRST = 100;
/** A suggestion joins all its assets, so they have to come at once. */
const MOST = 500;

const SCOPES = ['unsorted', 'all'] as const;
type Scope = (typeof SCOPES)[number];

type AddAssetsPageProps = {
  readonly id: string;
  /** The system was made from a suggestion, so its assets are already chosen. */
  readonly suggested: boolean;
};

export function AddAssetsPage({ id, suggested }: AddAssetsPageProps) {
  const unsorted = useResource(`${API.assets}?unsorted=true&limit=${MOST}`, assetPage);

  return (
    <Answer state={useResource(itemPath(API.systems, id), systemDetail)}>
      {(system) => <Answer state={unsorted}>{({ assets }) => <Choice system={system} first={suggested ? assets.filter((asset) => isMeant(asset, system)) : []} unsorted={assets.length} />}</Answer>}
    </Answer>
  );
}

function isMeant({ suggestion }: AssetSummary, { id, state }: SystemDetail): boolean {
  return suggestion !== null && (suggestion.systemId === id || suggestion.systemName === state.name);
}

type ChoiceProps = { readonly system: SystemDetail; /** Chosen from the beginning. */ readonly first: readonly AssetSummary[]; readonly unsorted: number };

/** What has no system comes first. Everything else is found by its name, however much there is. */
function Choice({ system, first, unsorted }: ChoiceProps) {
  const words = text.assets.addPage;
  const { id, state } = system;
  const office = useOffice();
  const [chosen, setChosen] = useState(first);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<Scope>(unsorted > 0 ? 'unsorted' : 'all');
  const scopes = { unsorted: text.assets.unsorted, all: text.common.all };
  const back = office ? ([text.assets.title, pathOf('assets')] as const) : ([text.nav.systems, pathOf('systems')] as const);
  const toggle = (asset: AssetSummary) => setChosen(chosen.some((item) => item.id === asset.id) ? chosen.filter((item) => item.id !== asset.id) : [...chosen, asset]);

  return (
    <>
      <PageTop title={words.title(state.name)} crumbs={[back, [state.name, pathOf('systems', { id })]]} here={words.crumb}>
        <input class="search" type="search" aria-label={text.common.search} placeholder={text.common.search} value={query} onInput={(event) => setQuery(event.currentTarget.value)} />
      </PageTop>
      <Tabs label={words.title(state.name)} value={scope} tabs={SCOPES.map((tab) => ({ id: tab, name: scopes[tab], ...(tab === 'unsorted' && { count: unsorted }) }))} onChange={(next: Scope) => setScope(next)} />
      <Candidates system={system} query={{ ...(scope === 'unsorted' && { unsorted: 'true' }), ...(query.trim() && { q: query.trim() }) }} chosen={chosen} onToggle={toggle} />
      <Finish system={system} chosen={chosen} />
    </>
  );
}

type CandidatesProps = { readonly system: SystemDetail; readonly query: Readonly<Record<string, string>>; readonly chosen: readonly AssetSummary[]; onToggle(asset: AssetSummary): void };

function Candidates({ system, query, chosen, onToggle }: CandidatesProps) {
  const words = text.assets.addPage;
  const { data, more } = usePaged(API.assets, query, assetPage, FIRST);
  const systems = useResource(API.systems, systemsSchema).data?.systems ?? [];
  const nameOf = (systemId: string) => systems.find((item) => item.id === systemId)?.name ?? '';
  const place = (asset: AssetSummary) => (isMeant(asset, system) ? 0 : asset.systemId === null ? 1 : 2);
  const shown = (data?.assets ?? []).filter((asset) => asset.systemId !== system.id && isPresent(asset)).toSorted((a, b) => place(a) - place(b) || a.name.localeCompare(b.name));

  if (!data) return <p class="dim">{text.common.loading}</p>;
  if (shown.length === 0) return <p class="empty">{query['q'] ? text.common.noMatch : data.total === 0 ? text.assets.nothingFound : words.everything}</p>;

  return (
    <>
      <ul class="choose" aria-label={words.title(system.state.name)}>
        {shown.map((asset) => (
          <li key={asset.id}>
            <label>
              <input type="checkbox" checked={chosen.some(({ id }) => id === asset.id)} onChange={() => onToggle(asset)} />
              <span class="line-title">
                <AssetName asset={asset} /> <span class="dim">{asset.types.map((type) => text.assets.kinds[type]).join(', ')}</span>
              </span>
              <span class="line-detail">{text.assets.seenBy(sourceNames(asset.sources.map(({ kind }) => kind), text.assets.sourceNames))}</span>
              <span class="line-end">{asset.systemId ? words.moves(nameOf(asset.systemId)) : text.assets.noSystem}</span>
            </label>
          </li>
        ))}
      </ul>
      {more && (
        <button type="button" class="link more" onClick={more}>
          {text.common.showAll(data.total - data.assets.length)}
        </button>
      )}
    </>
  );
}

function Finish({ system: { id, state, summary }, chosen }: { readonly system: SystemDetail; readonly chosen: readonly AssetSummary[] }) {
  const words = text.assets.addPage;
  const action = useAction();
  const why = useWhy();
  const [keep, setKeep] = useState(false);
  const moving = chosen.filter(({ systemId }) => systemId !== null).length;
  const start = commonStart(chosen.map(({ name }) => name));

  function save() {
    if (why.isMissing()) return;

    void action.run(async () => {
      await why.send(async (reason) => {
        if (await putAssets(id, state.revision, chosen.map((asset) => asset.id), keep, reason)) say(words.moved(chosen.length, moving));

        openPage('systems', { id });
      });
    });
  }

  return (
    <div class="choose-end">
      <label class="check">
        <input type="checkbox" checked={keep} disabled={chosen.length === 0} onChange={() => setKeep(!keep)} />
        <span>{start ? words.keepStart(shortName(start)) : words.keep}</span>
      </label>
      {moving > 0 && (
        <p class="hint" role="status">
          {words.willMove(moving)}
        </p>
      )}
      {why.field}
      <FormFailure failure={action.failure} />
      <div class="foot">
        <button type="button" class="button button-main" disabled={action.busy || chosen.length === 0} onClick={save}>
          {words.done(chosen.length)}
        </button>
        <button type="button" class="button" onClick={() => openPage('systems', { id })}>
          {state.rules.length === 0 && summary.assetCount === 0 ? words.later : text.common.cancel}
        </button>
      </div>
    </div>
  );
}
