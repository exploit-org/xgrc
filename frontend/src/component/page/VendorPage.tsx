import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { vendorDetail, type VendorDetail } from '../../model/api.gen.ts';
import { changeVendor } from '../../service/vendors.ts';
import { useLead, useIsOwner, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { NameLinks } from '../common/NameLinks.tsx';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { EraseContent, erasableFile } from '../common/EraseContent.tsx';
import { More } from '../common/Facts.tsx';
import { History } from '../common/History.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { HandOver } from '../person/HandOver.tsx';
import { TextForm } from '../system/SystemFacts.tsx';
import { Duties, dutiesOf } from '../vendor/Duties.tsx';
import { LeaveForm } from '../vendor/NeedForms.tsx';
import { Needs } from '../vendor/Needs.tsx';
import { Left } from '../vendor/Left.tsx';
import { VendorFacts } from '../vendor/VendorFacts.tsx';

export function VendorPage({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.vendors, id), vendorDetail)}>{(vendor) => <Vendor vendor={vendor} />}</Answer>;
}

function Vendor({ vendor }: { readonly vendor: VendorDetail }) {
  const words = text.vendors;
  const office = useOffice();
  const { state, runs, history } = vendor;
  const mayChange = useLead();
  const own = useIsOwner(state.owner);
  const [renaming, setRenaming] = useState(false);
  const back = office ? ([text.assets.tabs.vendors, pathOf('assets', { tab: 'vendors' })] as const) : ([text.nav.work, pathOf('home')] as const);

  return (
    <>
      <PageTop title={state.name} crumbs={[back]} here={words.crumb}>
        {mayChange && (
          <button type="button" class="button" aria-expanded={renaming} onClick={() => setRenaming(!renaming)}>
            {text.common.change}
          </button>
        )}
      </PageTop>
      {renaming && (
        <Box>
          <TextForm label={words.newVendor.name} value={state.name} onSave={(name) => changeVendor(vendor, { name })} onClose={() => setRenaming(false)} />
        </Box>
      )}
      <WaitingBox waiting={vendor.summary.waiting} />
      <Left vendor={vendor} mayChange={mayChange} />
      <VendorFacts vendor={vendor} mayChange={mayChange} />
      {!state.exit && (
        <Section title={words.required}>
          <Needs vendor={vendor} mayChange={mayChange} />
        </Section>
      )}
      {dutiesOf(vendor).length > 0 && (
        <Section title={words.duties}>
          <Duties vendor={vendor} mayChange={mayChange} />
        </Section>
      )}
      {runs.length > 0 && (
        <Section title={words.runs}>
          <p>
            <NameLinks page="systems" items={runs} />
          </p>
        </Section>
      )}
      {own && !mayChange && <HandOver kind="VENDOR" id={vendor.summary.id} />}
      <EraseContent contents={[...erasableFile(state.agreement?.file ?? null), ...state.assurances.flatMap(({ proof }) => erasableFile(proof.file))]} />
      <History changes={history} />
      {mayChange && !state.exit && !vendor.summary.waiting && (
        <More title={words.leave}>
          <LeaveForm vendor={vendor} onClose={() => {}} />
        </More>
      )}
    </>
  );
}
