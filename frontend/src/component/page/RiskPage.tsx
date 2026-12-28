import { API } from '../../constant/api.ts';
import { riskDetail, type RiskDetail } from '../../model/api.gen.ts';
import { changeRisk } from '../../service/risks.ts';
import { useLead, useMethod, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { isAboveLimit, ratesLike } from '../../util/rating.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { More } from '../common/Facts.tsx';
import { History } from '../common/History.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { Decision } from '../risk/Decision.tsx';
import { Money } from '../risk/Money.tsx';
import { Protections } from '../risk/Protections.tsx';
import { RiskSystems } from '../risk/RiskSystems.tsx';
import { RiskFacts } from '../risk/RiskFacts.tsx';

export function RiskPage({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.risks, id), riskDetail)}>{(risk) => <Risk risk={risk} />}</Answer>;
}

/** Some descriptions only say the title once more. */
function isRepeated(description: string, title: string): boolean {
  const plain = (value: string) => value.trim().replace(/\.$/, '').toLowerCase();

  return plain(description) === plain(title);
}

function Risk({ risk }: { readonly risk: RiskDetail }) {
  const words = text.risks;
  const { state, blind, history } = risk;
  const mayChange = useLead();
  const office = useOffice();
  const back = office ? ([words.title, pathOf('risks')] as const) : ([text.nav.work, pathOf('home')] as const);
  const current = useMethod();
  const old = current !== null && !ratesLike(current, risk.method);

  return (
    <>
      <PageTop title={state.title} crumbs={[back]} here={words.crumb} lead={isRepeated(state.description, state.title) ? undefined : state.description} />
      {old && (
        <Box tone="ask">
          <p>{words.rateAgain}</p>
        </Box>
      )}
      <WaitingBox waiting={risk.summary.waiting} />
      <Decision risk={risk} mayChange={mayChange} />
      <RiskFacts risk={risk} mayChange={mayChange} />
      <RiskSystems risk={risk} mayChange={mayChange} />
      <Protections risk={risk} mayChange={mayChange} />
      {blind && (
        <Section title={words.blind}>
          <ul class="bullets">
            {blind.split(';').map((item) => (
              <li key={item}>{item.trim()}</li>
            ))}
          </ul>
        </Section>
      )}
      <Money risk={risk} mayChange={mayChange} />
      <History changes={history} />
      {mayChange && (
        <More title={words.close}>
          <InlineForm initial={null} action={words.close} needsReason={() => isAboveLimit(risk.method, state.level)} onSave={(_none, changeReason) => changeRisk(risk, { closed: true, changeReason })} onClose={() => {}}>
            {() => <p class="dim">{words.closeText}</p>}
          </InlineForm>
        </More>
      )}
    </>
  );
}
