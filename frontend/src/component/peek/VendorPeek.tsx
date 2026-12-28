import { API } from '../../constant/api.ts';
import { vendorDetail } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Icon } from '../common/Icon.tsx';
import { Section } from '../common/PageTop.tsx';
import { Needs } from '../vendor/Needs.tsx';
import { VendorFacts } from '../vendor/VendorFacts.tsx';
import { PeekFrame } from './PeekFrame.tsx';

export function VendorPeek({ id }: { readonly id: string }) {
  const state = useResource(itemPath(API.vendors, id), vendorDetail);

  return (
    <PeekFrame peek={{ kind: 'vendor', id }} icon={<Icon name="vendor" />} title={state.data?.state.name ?? ''}>
      <Answer state={state}>
        {(vendor) => (
          <>
            <VendorFacts vendor={vendor} />
            <Section title={text.vendors.required}>
              <Needs vendor={vendor} mayChange={false} />
            </Section>
          </>
        )}
      </Answer>
    </PeekFrame>
  );
}
