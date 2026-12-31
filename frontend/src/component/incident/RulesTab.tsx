import { API } from '../../constant/api.ts';
import { incidentRules, retention } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { Section } from '../common/PageTop.tsx';
import { ClockBox } from './ClockBox.tsx';
import { DutyRules } from './DutyRules.tsx';
import { Holds } from './Holds.tsx';
import { LevelRules } from './LevelRules.tsx';
import { RetentionFacts } from './RetentionFacts.tsx';

/** What the company has decided once: how bad is bad, who is told, and how long everything stays. */
export function RulesTab() {
  const words = text.rules;
  const lead = useLead();
  const rules = useResource(API.incidentRules, incidentRules);
  const keeping = useResource(API.retention, retention);

  return (
    <>
      {keeping.data && <ClockBox doubt={keeping.data.clock} mayConfirm={lead} />}
      <Answer state={rules}>
        {(current) => (
          <>
            <WaitingBox waiting={current.waiting} />
            <Section title={words.levels}>
              <LevelRules rules={current} mayChange={lead} />
            </Section>
            <Section title={words.duties}>
              <DutyRules rules={current} mayChange={lead} />
            </Section>
          </>
        )}
      </Answer>
      {keeping.data && (
        <Section title={words.retention}>
          <WaitingBox waiting={keeping.data.waiting} />
          <RetentionFacts retention={keeping.data} mayChange={lead} />
        </Section>
      )}
      <Section title={words.holds}>
        <Holds mayChange={lead} />
      </Section>
    </>
  );
}
