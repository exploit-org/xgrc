import { API } from '../../constant/api.ts';
import { riskDetail } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Icon } from '../common/Icon.tsx';
import { Section } from '../common/PageTop.tsx';
import { Decision } from '../risk/Decision.tsx';
import { ProtectionLines } from '../risk/Protections.tsx';
import { RiskSystems } from '../risk/RiskSystems.tsx';
import { RiskFacts } from '../risk/RiskFacts.tsx';
import { PeekFrame } from './PeekFrame.tsx';

export function RiskPeek({ id }: { readonly id: string }) {
  const state = useResource(itemPath(API.risks, id), riskDetail);

  return (
    <PeekFrame peek={{ kind: 'risk', id }} icon={<Icon name="risk" />} title={state.data?.state.title ?? ''}>
      <Answer state={state}>
        {(risk) => (
          <>
            <Decision risk={risk} />
            <RiskFacts risk={risk} />
            <RiskSystems risk={risk} mayChange={false} />
            <Section title={text.risks.protections}>
              <ProtectionLines risk={risk} />
            </Section>
          </>
        )}
      </Answer>
    </PeekFrame>
  );
}
