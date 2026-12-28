import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { decision as decisionSchema, type ControlDetail, type Decision } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { addMonths, toDay } from '../../util/calendar.ts';
import { More } from '../common/Facts.tsx';
import { Box } from '../common/PageTop.tsx';
import { AreaField, DayField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';

/** After a year somebody has to vouch again. */
const VOUCHED_MONTHS = 12;

/** Ways around a control. They are rare, so they stay behind one quiet line. */
export function OtherOptions({ control: { summary, decisions, waiting } }: { readonly control: ControlDetail }) {
  const words = text.control;
  const lead = useLead();
  const [open, setOpen] = useState<'never' | 'vouch' | null>(null);
  const decided = decisions.some(({ target }) => target === 'COMPANY');
  const decide = (kind: Decision['kind'], reason: string, until: string | null) => record('POST', API.controlDecisions, decisionSchema, { controlId: summary.id, target: 'COMPANY', targetId: '', kind, reason, until });
  const close = () => setOpen(null);

  if (!lead || decided || waiting) return null;

  return (
    <More title={words.otherOptions}>
      {open === null && (
        <div class="buttons">
          <button type="button" class="button" onClick={() => setOpen('vouch')}>
            {words.vouch}
          </button>
          <button type="button" class="button" onClick={() => setOpen('never')}>
            {words.decide}
          </button>
        </div>
      )}
      {open && (
        <Box>
          {open === 'never' ? <ReasonForm label={words.decideWhy} onReason={(reason) => decide('NOT_APPLICABLE', reason, null)} onClose={close} /> : <VouchForm onVouch={(reason, until) => decide('VOUCHED', reason, until)} onClose={close} />}
        </Box>
      )}
    </More>
  );
}

function VouchForm({ onVouch, onClose }: { onVouch(reason: string, until: string): Promise<unknown>; onClose(): void }) {
  const words = text.control;
  const today = toDay(Date.now());

  return (
    <InlineForm
      initial={{ reason: '', until: addMonths(today, VOUCHED_MONTHS) }}
      check={({ reason, until }) => (reason.trim() === '' ? text.problem.required : until <= today ? text.problem.dateFuture : undefined)}
      onSave={({ reason, until }) => onVouch(reason.trim(), until)}
      onClose={onClose}
    >
      {({ reason, until }, set, problem) => (
        <>
          <AreaField label={words.vouchWhy} placeholder={words.vouchHint} value={reason} problem={reason.trim() === '' ? problem : undefined} onChange={(next) => set({ reason: next, until })} />
          <DayField label={text.common.until} value={until} problem={reason.trim() === '' ? undefined : problem} onChange={(next) => set({ reason, until: next })} />
        </>
      )}
    </InlineForm>
  );
}
