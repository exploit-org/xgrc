import { API } from '../../constant/api.ts';
import { assetPage } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { usePaged } from '../../util/usePaged.ts';
import { AssetLines } from './AssetLines.tsx';

const FIRST = 8;

type AssetListProps = {
  /** What the server looks for, such as the ID of a system. */
  readonly query: Readonly<Record<string, string>>;
  readonly label: string;
  readonly peek?: boolean;
  readonly empty: string;
};

/** Assets from the server, the failing ones first. A system can have thousands, so they come in parts. */
export function AssetList({ query, label, peek = false, empty }: AssetListProps) {
  const { data, more, failed } = usePaged(API.assets, query, assetPage, FIRST);

  if (failed) return <p class="problem">{text.failure.titles.server}</p>;
  if (!data) return <p class="dim group-empty">{text.common.loading}</p>;
  if (data.total === 0) return <p class="dim group-empty">{empty}</p>;

  return (
    <>
      <AssetLines assets={data.assets} label={label} peek={peek} />
      {more && (
        <button type="button" class="link more" onClick={more}>
          {text.common.showAll(data.total - data.assets.length)}
        </button>
      )}
      {!more && data.total > data.assets.length && <p class="dim">{text.common.more(data.total - data.assets.length)}</p>}
    </>
  );
}
