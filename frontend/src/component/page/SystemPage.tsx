import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { systemDetail, type AssetRule, type SystemDetail } from '../../model/api.gen.ts';
import { changeSystem } from '../../service/systems.ts';
import { useLead, useIsOwner, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { AssetList } from '../asset/AssetList.tsx';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { More } from '../common/Facts.tsx';
import { History } from '../common/History.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { RiskLines } from '../common/RiskLines.tsx';
import { FormFailure } from '../form/Form.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { RecoverySection } from '../recovery/RecoverySection.tsx';
import { HandOver } from '../person/HandOver.tsx';
import { SystemFacts, TextForm } from '../system/SystemFacts.tsx';
import { VendorLines } from '../vendor/VendorLines.tsx';
import { FindingLines } from '../work/FindingLines.tsx';

export function SystemPage({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.systems, id), systemDetail)}>{(system) => <System system={system} />}</Answer>;
}

function System({ system }: { readonly system: SystemDetail }) {
  const words = text.assets.system;
  const office = useOffice();
  const { id, state, findings, findingCount, vendors, risks, history } = system;
  const mayChange = useLead();
  const own = useIsOwner(state.owner);
  const operates = useIsOwner(state.operator);
  const mayFill = mayChange || own;
  const [renaming, setRenaming] = useState(false);
  const back = office ? ([text.assets.title, pathOf('assets')] as const) : ([text.nav.systems, pathOf('systems')] as const);

  return (
    <>
      <PageTop title={state.name} crumbs={[back]} here={words.crumb}>
        {mayChange && (
          <button type="button" class="button" onClick={() => setRenaming(!renaming)}>
            {text.common.change}
          </button>
        )}
        {mayFill && (
          <Link class="button button-main" to={pathOf('systems', { id, part: 'add' })}>
            {words.addAssets}
          </Link>
        )}
      </PageTop>
      {renaming && (
        <div class="box" data-tone="soft">
          <TextForm label={text.assets.newSystemPage.name} value={state.name} onSave={(name) => changeSystem(system, { name })} onClose={() => setRenaming(false)} />
        </div>
      )}
      <WaitingBox waiting={system.waiting} />
      <SystemFacts system={system} />
      <RecoverySection system={system} mayChange={mayChange && !system.waiting} />
      {findings.length > 0 && (
        <Section title={words.fix} count={findingCount}>
          <FindingLines findings={findings} total={findingCount} label={words.fix} />
        </Section>
      )}
      <Parts system={system} mayChange={mayChange} mayFill={mayFill} />
      {vendors.length > 0 && (
        <Section title={words.vendors}>
          <VendorLines vendors={vendors} peek={false} />
        </Section>
      )}
      {risks.length > 0 && (
        <Section title={words.risks}>
          <RiskLines risks={risks} label={words.risks} />
        </Section>
      )}
      {own && !mayChange && <HandOver kind="SYSTEM" id={id} />}
      {operates && !own && !mayChange && <HandOver kind="OPERATOR" id={id} />}
      <History changes={history} />
      {mayChange && !state.closed && (
        <More title={words.close}>
          <InlineForm initial={null} action={words.close} needsReason={() => true} onSave={(_none, reason) => changeSystem(system, { closed: true, reason })} onClose={() => {}}>
            {() => <p class="dim">{words.closeText}</p>}
          </InlineForm>
        </More>
      )}
    </>
  );
}

function Parts({ system, mayChange, mayFill }: { readonly system: SystemDetail; readonly mayChange: boolean; readonly mayFill: boolean }) {
  const words = text.assets.system;
  const { id, summary, state } = system;
  const rules = state.rules.filter(({ kind }) => kind !== 'ASSET');

  return (
    <Section title={words.parts} count={summary.assetCount}>
      {summary.assetCount === 0 && mayFill && (
        <Link class="button button-main" to={pathOf('systems', { id, part: 'add' })}>
          {words.addAssets}
        </Link>
      )}
      <AssetList query={{ systemId: id }} label={words.parts} empty={words.empty} />
      {rules.map((rule) => (
        <Rule key={`${rule.kind}/${rule.value}`} rule={rule} system={system} mayChange={mayChange} />
      ))}
    </Section>
  );
}

/** What puts new assets here without a person, and a way to stop it. */
function Rule({ rule, system, mayChange }: { readonly rule: AssetRule; readonly system: SystemDetail; readonly mayChange: boolean }) {
  const words = text.assets.system;
  const action = useAction();
  const sentence = { ASSET: () => '', NAME_PREFIX: words.keep, APPLICATION_TAG: words.keepTag, SOURCE: words.keepSource }[rule.kind](rule.value || (rule.sourceId ?? ''));
  const stop = () => action.run(async () => void (await changeSystem(system, { rules: system.state.rules.filter((item) => item !== rule) })));

  return (
    <p class="hint">
      {sentence}{' '}
      {mayChange && (
        <button type="button" class="link" disabled={action.busy} onClick={() => void stop()}>
          {words.stopRule}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </p>
  );
}
