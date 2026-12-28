import { API } from '../../constant/api.ts';
import { systemDetail } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { useResource } from '../../util/useResource.ts';
import { FromArea } from '../area/FromArea.tsx';
import { Answer } from '../common/Answer.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { Icon } from '../common/Icon.tsx';
import { Section } from '../common/PageTop.tsx';
import { ImportanceText } from '../system/ImportanceFact.tsx';
import { FindingLines } from '../work/FindingLines.tsx';
import { PeekFrame } from './PeekFrame.tsx';

export function SystemPeek({ id }: { readonly id: string }) {
  const words = text.assets.system;
  const state = useResource(itemPath(API.systems, id), systemDetail);

  return (
    <PeekFrame peek={{ kind: 'system', id }} icon={<Icon name="assets" />} title={state.data?.state.name ?? ''}>
      <Answer state={state}>
        {(system) => (
          <>
            <Facts>
              <Fact name={text.common.owner}>
                <OwnerName owner={system.summary.owner} asked={system.summary.ownOwner !== null} /> {!system.summary.ownOwner && <FromArea areaId="technology" />}
              </Fact>
              <Fact name={words.importance}>
                <ImportanceText value={system.importance} />
              </Fact>
              <Fact name={words.parts}>{system.summary.assetCount}</Fact>
            </Facts>
            {system.findings.length > 0 && (
              <Section title={words.fix} count={system.findingCount}>
                <FindingLines findings={system.findings} total={system.findingCount} label={words.fix} />
              </Section>
            )}
          </>
        )}
      </Answer>
    </PeekFrame>
  );
}
