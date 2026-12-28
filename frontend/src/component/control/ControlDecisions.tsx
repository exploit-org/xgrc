import { API } from '../../constant/api.ts';
import { decision as decisionSchema, type Decision } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { Box, Section } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';

/** What people decided about a control, always with a reason. */
export function ControlDecisions({ decisions }: { readonly decisions: readonly Decision[] }) {
  if (decisions.length === 0) return null;

  return (
    <Section title={text.control.decisions}>
      {decisions.map((decision) => (
        <DecisionBox key={decision.id} decision={decision} />
      ))}
    </Section>
  );
}

function DecisionBox({ decision: { id, revision, kind, target, targetName, reason, until, overdue, recordedBy, confirmedBy } }: { readonly decision: Decision }) {
  const words = text.control;
  const lead = useLead();
  const action = useAction();
  const end = () => action.run(async () => void (await record('PUT', itemPath(API.controlDecisions, id), decisionSchema, { revision, reason, until, closed: true })));

  return (
    <Box tone={overdue ? 'ask' : 'soft'}>
      <p>
        <b>
          {target === 'COMPANY' ? words.company : targetName}: {words.decision[kind]}
        </b>
        {until && `, ${overdue ? words.overdue : words.until(formatDay(until))}`}
      </p>
      <p>
        {reason} <span class="dim">{text.finding.exceptionBy(recordedBy.name, confirmedBy)}</span>
      </p>
      {lead && (
        <button type="button" class="link quiet" disabled={action.busy} onClick={() => void end()}>
          {words.end}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </Box>
  );
}
