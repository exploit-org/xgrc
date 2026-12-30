import { API } from '../../constant/api.ts';
import { controlDetail, type ControlDetail } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { useOffice } from '../../service/user.ts';
import { NextStepBox } from '../control/NextStepBox.tsx';
import { OtherOptions } from '../control/OtherOptions.tsx';
import { ControlDecisions } from '../control/ControlDecisions.tsx';
import { ControlFacts } from '../control/ControlFacts.tsx';
import { Places } from '../control/Places.tsx';
import { Suggestions } from '../control/Suggestions.tsx';
import { Weeks } from '../control/Weeks.tsx';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { RiskLines } from '../common/RiskLines.tsx';

export function ControlPage({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.controls, id), controlDetail)}>{(control) => <Control control={control} />}</Answer>;
}

function Control({ control }: { readonly control: ControlDetail }) {
  const words = text.control;
  const office = useOffice();
  const { summary, objective, places, weeks, risks, statements, decisions } = control;

  return (
    <>
      <PageTop title={summary.title} crumbs={[office ? [text.controls.title, pathOf('controls')] : [text.nav.work, pathOf('home')]]} here={words.crumb} lead={objective} />
      <WaitingBox waiting={control.waiting} />
      <NextStepBox control={control} />
      <ControlFacts control={control} />
      <Suggestions control={control} />
      <ControlDecisions decisions={decisions} />
      {summary.behind === 'MACHINE' && places.length > 0 && (
        <Section title={words.places} count={summary.places}>
          <Places places={places} total={summary.places} />
        </Section>
      )}
      <Section title={words.weeks}>
        <Weeks weeks={weeks} />
      </Section>
      {risks.length > 0 && (
        <Section title={words.risks} count={risks.length}>
          <RiskLines risks={risks} label={words.risks} />
        </Section>
      )}
      {statements.length > 0 && (
        <Section title={words.statements}>
          <Lines label={words.statements}>
            {statements.map(({ policyId, policyTitle, statementId, text: rule }) => (
              <Line key={`${policyId}/${statementId}`} name={`statement/${policyId}/${statementId}`} to={pathOf('policies', { id: policyId, rule: statementId })} start={<Icon name="document" />} title={rule} detail={`${policyTitle}, ${statementId}`} />
            ))}
          </Lines>
        </Section>
      )}
      <OtherOptions control={control} />
    </>
  );
}
