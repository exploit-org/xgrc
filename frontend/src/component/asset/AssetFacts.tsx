import type { AssetDetail } from '../../model/api.gen.ts';
import { saveAssetRecord } from '../../service/assets.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { nameOfLocation } from '../../util/location.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { OwnerName } from '../common/Avatar.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { OwnerForm } from '../form/OwnerForm.tsx';
import { useLevelName } from '../common/Names.tsx';

/** Everything comes from the system, except when this one asset has an owner of its own. */
export function AssetFacts({ asset }: { readonly asset: AssetDetail }) {
  const { summary, systemName, rule, note, suggestedOwner, history } = asset;
  const lead = useLead();
  const words = text.assets.asset;
  const levelName = useLevelName();
  const put = history.find(({ kind }) => kind === 'SORTED' || kind === 'MOVED');
  const why = rule && (rule.kind === 'ASSET' && put?.by ? words.putBy(put.by, formatDay(put.at)) : words.ruleWhy[rule.kind]);
  const { systemId, owner, ownOwner, importance, state, name, location } = summary;

  return (
    <Facts>
      <Fact name={words.system}>
        {systemId ? (
          <>
            <Link to={pathOf('systems', { id: systemId })}>{systemName}</Link> <span class="dim">{why}</span>
          </>
        ) : (
          <span class="open-question">{text.assets.unsorted}</span>
        )}
      </Fact>
      {systemId || ownOwner ? (
        <Fact name={words.owner} edit={lead && ((close) => <AssetOwnerForm asset={asset} onClose={close} />)}>
          <OwnerName owner={owner} asked={ownOwner !== null} /> {!ownOwner && <span class="dim">{text.owner.asSystem}</span>}
        </Fact>
      ) : (
        suggestedOwner && <Fact name={words.owner}>{words.suggestedOwner(suggestedOwner)}</Fact>
      )}
      {importance !== 'NOT_RATED' && (
        <Fact name={text.assets.system.importance}>
          {levelName(importance)} <span class="dim">{text.assets.importance.asSystem}</span>
        </Fact>
      )}
      {state !== 'IN_USE' && (
        <Fact name={words.state}>
          {text.assets.states[state]} <span class="dim">{note}</span>
        </Fact>
      )}
      <Fact name={words.place}>{nameOfLocation(location, name)}</Fact>
    </Facts>
  );
}

/** An empty name gives the asset back to the owner of its system. */
function AssetOwnerForm({ asset, onClose }: { readonly asset: AssetDetail; onClose(): void }) {
  const { ownOwner, owner } = asset.summary;

  return (
    <>
      <OwnerForm owner={ownOwner ?? owner} needed onSave={(next) => saveAssetRecord(asset, { owner: next })} onClose={onClose} />
      {ownOwner && (
        <InlineForm initial={null} action={text.assets.asset.toSystemOwner} onSave={() => saveAssetRecord(asset, { owner: null })}>
          {() => null}
        </InlineForm>
      )}
    </>
  );
}
