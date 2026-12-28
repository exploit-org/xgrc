import { API } from '../../constant/api.ts';
import { myWork } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { VendorLines } from '../vendor/VendorLines.tsx';
import { WorkView } from '../work/WorkView.tsx';

/** Everything of one person. It never names a standard. */
export function WorkPage() {
  return (
    <>
      <PageTop title={text.work.title} />
      <Answer state={useResource(API.myWork, myWork)}>
        {({ work, vendors }) => (
          <WorkView work={work}>
            {vendors.length > 0 && (
              <Section title={text.work.vendors}>
                <VendorLines vendors={vendors} own peek={false} />
              </Section>
            )}
          </WorkView>
        )}
      </Answer>
    </>
  );
}
