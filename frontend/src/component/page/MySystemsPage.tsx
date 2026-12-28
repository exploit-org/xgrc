import { API } from '../../constant/api.ts';
import { systems as systemsSchema } from '../../model/api.gen.ts';
import { useOffice, useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { useResource } from '../../util/useResource.ts';
import { UnsortedAssets } from '../asset/UnsortedAssets.tsx';
import { Answer } from '../common/Answer.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { SystemLines } from '../system/SystemLines.tsx';

/** The systems of the signed-in person, and new assets that might belong to them. */
export function MySystemsPage() {
  const office = useOffice();
  const { subject } = useUser();

  return (
    <>
      <PageTop title={text.nav.systems} />
      <Answer state={useResource(API.systems, systemsSchema)}>
        {({ systems, unsorted }) => (
          <>
            <SystemLines systems={office ? systems.filter((system) => [system.owner, system.operator].some((person) => person?.subject === subject)) : systems} />
            {unsorted > 0 && (
              <Section title={text.assets.unsorted} count={unsorted}>
                <UnsortedAssets />
              </Section>
            )}
          </>
        )}
      </Answer>
    </>
  );
}
