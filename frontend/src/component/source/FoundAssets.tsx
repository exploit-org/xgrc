import { API } from '../../constant/api.ts';
import { assetPage } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { groupSuggestions } from '../../util/asset.ts';
import { pathOf } from '../../util/route.ts';
import { usePolling } from '../../util/usePolling.ts';
import { useResource } from '../../util/useResource.ts';
import { AssetLines } from '../asset/AssetLines.tsx';
import { Suggestion } from '../asset/Suggestion.tsx';
import { Link } from '../common/Link.tsx';
import { useFold } from '../common/Lines.tsx';
import { Step } from './Step.tsx';

const MOST = 500;

type FoundAssetsProps = {
  readonly sourceId: string;
  /** The source is still making its own list, so more assets will come. */
  readonly growing: boolean;
};

/** What the new source found, with the ideas of the server about where it belongs. */
export function FoundAssets({ sourceId, growing }: FoundAssetsProps) {
  const { data, reload } = useResource(`${API.assets}?limit=${MOST}`, assetPage);
  const own = data?.assets.filter(({ sources }) => sources.some((source) => source.sourceId === sourceId)) ?? [];
  const unsorted = own.filter(({ systemId }) => systemId === null);
  const { shown, more } = useFold(unsorted);

  usePolling(own.length === 0, reload);

  return (
    <Step number={4} state="now" title={text.connect.foundPlain(own.length)}>
      {growing && <p class="hint">{text.connect.growing}</p>}
      {unsorted.length > 0 && <p class="lead">{text.sources.foundText}</p>}
      {groupSuggestions(unsorted).map(({ key, suggestion, assets }) => (
        <Suggestion key={key} suggestion={suggestion} assets={assets} />
      ))}
      <AssetLines assets={shown} label={text.connect.foundPlain(own.length)} />
      {more}
      <div class="buttons after-lines">
        <Link class="button button-main" to={pathOf('assets', { tab: 'unsorted' })}>
          {text.sources.sort}
        </Link>
        <Link class="button" to={pathOf('connect')}>
          {text.connect.more}
        </Link>
      </div>
    </Step>
  );
}
