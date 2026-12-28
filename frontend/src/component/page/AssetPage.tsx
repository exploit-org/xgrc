import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { assetDetail, type AssetDetail } from '../../model/api.gen.ts';
import { saveAssetRecord } from '../../service/assets.ts';
import { useLead, useIsOwner, useMaySort, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { shortName } from '../../util/name.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { AssetControls } from '../asset/AssetControls.tsx';
import { AssetFacts } from '../asset/AssetFacts.tsx';
import { MoveAssets } from '../asset/MoveAssets.tsx';
import { SeenBy } from '../asset/SeenBy.tsx';
import { Suggestion } from '../asset/Suggestion.tsx';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { Moment } from '../common/Day.tsx';
import { More } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { AssetName, sourceNames } from '../common/Names.tsx';
import { Box, PageTop, Section, type Crumb } from '../common/PageTop.tsx';
import { RiskLines } from '../common/RiskLines.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { HandOver } from '../person/HandOver.tsx';

export function AssetPage({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.assets, id), assetDetail)}>{(asset) => <Asset asset={asset} />}</Answer>;
}

function Asset({ asset }: { readonly asset: AssetDetail }) {
  const words = text.assets.asset;
  const office = useOffice();
  const { summary, systemName, controls, seenBy, risks } = asset;
  const lead = useLead();
  const own = useIsOwner(summary.owner);
  const mayMove = useMaySort() && (lead || own || summary.systemId === null);
  const ownsIt = useIsOwner(summary.ownOwner);
  const [moving, setMoving] = useState(false);
  const works = (status: string) => controls.filter((control) => control.status === status).length;
  const crumbs: readonly Crumb[] = [office ? [text.assets.title, pathOf('assets')] : [text.nav.systems, pathOf('systems')], ...(summary.systemId && systemName ? [[systemName, pathOf('systems', { id: summary.systemId })] as const] : [])];

  return (
    <>
      <PageTop title={shortName(summary.name)} name={<AssetName asset={summary} />} crumbs={crumbs} here={summary.types.map((type) => text.assets.kinds[type]).join(', ')}>
        {mayMove && (
          <button type="button" class="button" aria-expanded={moving} onClick={() => setMoving(!moving)}>
            {words.move}
          </button>
        )}
      </PageTop>
      {moving && (
        <Box>
          <MoveAssets assets={[summary]} onClose={() => setMoving(false)} />
        </Box>
      )}
      <WaitingBox waiting={asset.waiting} />
      {summary.suggestion && <Suggestion suggestion={summary.suggestion} assets={[summary]} />}
      <AssetFacts asset={asset} />
      <Section title={words.controls} count={controls.length > 0 && text.counts(works('PROVEN'), works('BROKEN'), works('UNKNOWN') + works('STALE'))}>
        <AssetControls controls={controls} />
      </Section>
      <Section title={words.seenBy}>
        <SeenBy sources={seenBy} />
        <Joined asset={asset} />
      </Section>
      {risks.length > 0 && (
        <Section title={words.risks}>
          <RiskLines risks={risks} label={words.risks} />
        </Section>
      )}
      <Events asset={asset} />
      {office && <Answers asset={asset} />}
      {ownsIt && !lead && <HandOver kind="ASSET" id={summary.id} />}
      {lead && <Retire asset={asset} />}
    </>
  );
}

/** Two sources can see one thing. The page says why it believes so, and a person can disagree. */
function Joined({ asset }: { readonly asset: AssetDetail }) {
  const words = text.assets.asset;
  const lead = useLead();
  const action = useAction();
  const split = (separate: boolean) => void action.run(async () => void (await saveAssetRecord(asset, { separate })));

  if (asset.separate)
    return (
      <Box>
        <p>{words.splitDone}</p>
        {lead && (
          <button type="button" class="button" disabled={action.busy} onClick={() => split(false)}>
            {words.rejoin}
          </button>
        )}
      </Box>
    );

  if (!asset.joinedBy) return null;

  const { start, identity, end } = words.joined(sourceNames(asset.seenBy.map(({ kind }) => kind), text.assets.sourceNames), asset.joinedBy);

  return (
    <Box>
      <p>
        {start}
        <b>{identity}</b>
        {end}
      </p>
      {lead && (
        <button type="button" class="button" disabled={action.busy} onClick={() => split(true)}>
          {words.split}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </Box>
  );
}

function Events({ asset: { history } }: { readonly asset: AssetDetail }) {
  const words = text.assets.asset;

  return (
    <More title={text.common.history}>
      <ol class="history">
        {history.map(({ at, kind, detail, by }) => (
          <li key={`${kind}/${at}`}>
            <span class="dim">
              <Moment value={at} />, {by ?? words.byItself}
            </span>
            <span>{[words.events[kind], detail].filter(Boolean).join(' ')}</span>
          </li>
        ))}
      </ol>
    </More>
  );
}

/** Signed answers of the sources, for somebody who has to prove it. */
function Answers({ asset: { controls } }: { readonly asset: AssetDetail }) {
  const checks = controls.flatMap((control) => control.checks).filter(({ observationId }) => observationId !== null);

  if (checks.length === 0) return null;

  return (
    <More title={text.common.details}>
      <ul class="plain">
        {checks.map(({ checkId, title, observationId }) => (
          <li key={checkId}>
            {title}. <Link to={pathOf('evidence', { id: observationId! })}>{text.assets.asset.answer}</Link>
          </li>
        ))}
      </ul>
    </More>
  );
}

function Retire({ asset }: { readonly asset: AssetDetail }) {
  const words = text.assets.asset;
  const action = useAction();
  const [asking, setAsking] = useState(false);
  const retired = asset.summary.state === 'RETIRED';

  if (retired)
    return (
      <button type="button" class="link quiet last" disabled={action.busy} onClick={() => void action.run(async () => void (await saveAssetRecord(asset, { retired: false })))}>
        {words.unretire}
      </button>
    );

  if (!asking)
    return (
      <button type="button" class="link quiet last" onClick={() => setAsking(true)}>
        {words.retire}
      </button>
    );

  return (
    <Box>
      <ReasonForm label={words.retireWhy} action={words.retire} onReason={(note) => saveAssetRecord(asset, { retired: true, note })} onClose={() => setAsking(false)} />
    </Box>
  );
}
