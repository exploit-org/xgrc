import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { assetDetail } from '../../model/api.gen.ts';
import { useLead, useIsOwner, useMaySort } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { shortName } from '../../util/name.ts';
import { itemPath } from '../../util/path.ts';
import { useResource } from '../../util/useResource.ts';
import { AssetControls } from '../asset/AssetControls.tsx';
import { AssetFacts } from '../asset/AssetFacts.tsx';
import { MoveAssets } from '../asset/MoveAssets.tsx';
import { Suggestion } from '../asset/Suggestion.tsx';
import { Answer } from '../common/Answer.tsx';
import { AssetIcon } from '../common/Names.tsx';
import { Section } from '../common/PageTop.tsx';
import { PeekFrame } from './PeekFrame.tsx';

export function AssetPeek({ id }: { readonly id: string }) {
  const state = useResource(itemPath(API.assets, id), assetDetail);
  const summary = state.data?.summary;
  const lead = useLead();
  const own = useIsOwner(summary?.owner ?? null);
  const mayMove = useMaySort() && (lead || own || summary?.systemId === null);
  const [moving, setMoving] = useState(false);

  return (
    <PeekFrame peek={{ kind: 'asset', id }} icon={summary && <AssetIcon types={summary.types} />} title={summary ? shortName(summary.name) : ''}>
      <Answer state={state}>
        {(asset) => (
          <>
            {asset.summary.suggestion && <Suggestion suggestion={asset.summary.suggestion} assets={[asset.summary]} />}
            <AssetFacts asset={asset} />
            {mayMove && !asset.summary.suggestion && !moving && (
              <button type="button" class="link quiet" onClick={() => setMoving(true)}>
                {text.assets.asset.move}
              </button>
            )}
            {moving && <MoveAssets assets={[asset.summary]} onClose={() => setMoving(false)} />}
            <Section title={text.assets.asset.controls}>
              <AssetControls controls={asset.controls} />
            </Section>
          </>
        )}
      </Answer>
    </PeekFrame>
  );
}
