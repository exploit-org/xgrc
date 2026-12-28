import type { AssetSummary } from '../../model/api.gen.ts';
import { assetDetail } from '../../model/api.gen.ts';
import { API } from '../../constant/api.ts';
import { isPresent, sortControls } from '../../util/asset.ts';
import { accountsIn } from '../../util/location.ts';
import { pathOf } from '../../util/route.ts';
import { useAhead } from '../../util/useAhead.ts';
import { Line, Lines } from '../common/Lines.tsx';
import { AssetDetailLine, AssetIcon, AssetName } from '../common/Names.tsx';
import { Squares } from '../common/Square.tsx';

type AssetLinesProps = {
  readonly assets: readonly AssetSummary[];
  readonly label: string;
  /** Next to the list instead of on its own page. */
  readonly peek?: boolean;
};

export function AssetLines({ assets, label, peek = false }: AssetLinesProps) {
  const accountOf = accountsIn(assets.map(({ location }) => location));
  const ahead = useAhead(API.assets, assetDetail);

  return (
    <Lines label={label} shift={assets.map(({ id }) => id).join()}>
      {assets.map((asset) => (
        <Line
          key={asset.id}
          name={`asset/${asset.id}`}
          to={peek ? undefined : pathOf('assets', { id: asset.id })}
          peek={{ kind: 'asset', id: asset.id }}
          ahead={ahead(asset.id)}
          faded={!isPresent(asset)}
          start={<AssetIcon types={asset.types} />}
          title={<AssetName asset={asset} />}
          detail={<AssetDetailLine asset={asset} account={accountOf(asset.location)} />}
          end={<Squares controls={sortControls(asset)} />}
        />
      ))}
    </Lines>
  );
}
