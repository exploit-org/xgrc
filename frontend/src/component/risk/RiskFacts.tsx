import type { RiskDetail } from '../../model/api.gen.ts';
import { changeRisk } from '../../service/risks.ts';
import { text } from '../../text/text.ts';
import { FromArea } from '../area/FromArea.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { OwnerForm } from '../form/OwnerForm.tsx';
import { LevelForm } from './RatingForms.tsx';
import { RiskMeter } from './RiskMeter.tsx';

/** The level now and who answers for it. */
export function RiskFacts({ risk, mayChange = false }: { readonly risk: RiskDetail; readonly mayChange?: boolean }) {
  const words = text.risks;
  const { summary, state, method } = risk;
  const { now, rank, ranks, aboveLimit } = summary.position;
  const describe = ({ likelihood, impact }: typeof state.level) => words.level(method.likelihoods[likelihood] ?? '', method.impacts[impact] ?? '');

  return (
    <Facts>
      <Fact name={words.now} edit={mayChange && ((close) => <LevelForm risk={risk} onClose={close} />)}>
        <RiskMeter level={now} rank={rank} ranks={ranks} aboveLimit={aboveLimit} /> <span class="dim">{describe(state.level)}</span>
      </Fact>
      <Fact name={words.owner} edit={mayChange && ((close) => <OwnerForm owner={state.owner} needed onSave={(owner) => changeRisk(risk, { owner: owner! })} onClose={close} />)}>
        <OwnerName owner={summary.owner} asked={summary.ownOwner !== null} /> {!summary.ownOwner && <FromArea areaId="security" />}
      </Fact>
    </Facts>
  );
}
