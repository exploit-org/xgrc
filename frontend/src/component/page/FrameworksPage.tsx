import { API } from '../../constant/api.ts';
import { framework, type Framework } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { AvailableFramework } from '../framework/AvailableFramework.tsx';
import { DraftsNote } from '../framework/LinkNotes.tsx';
import { FrameworkLines } from '../framework/FrameworkLines.tsx';

const FRAMEWORKS = array(framework);

/** Every framework that the company works with, one line each, and below it the others of the catalog. */
export function FrameworksPage() {
  return (
    <>
      <PageTop title={text.frameworks.title} />
      <Answer state={useResource(API.frameworks, FRAMEWORKS)}>{(all) => <Frameworks all={all} />}</Answer>
    </>
  );
}

function Frameworks({ all }: { readonly all: readonly Framework[] }) {
  const words = text.frameworks;
  const available = all.filter(({ inUse }) => !inUse);

  return (
    <>
      <DraftsNote />
      <FrameworkLines frameworks={all.filter(({ inUse }) => inUse)} />
      {available.length > 0 && (
        <Section title={words.available} count={available.length}>
          <ul class="plain available" aria-label={words.available}>
            {available.map((item) => (
              <AvailableFramework key={item.id} framework={item} />
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
