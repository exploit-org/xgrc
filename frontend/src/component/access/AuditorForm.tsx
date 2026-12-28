import { API } from '../../constant/api.ts';
import { access } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { addMonths, toDay } from '../../util/calendar.ts';
import { itemPath } from '../../util/path.ts';
import { useAction } from '../../util/useAction.ts';
import { DayField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

const USUAL_MONTHS = 1;
const LONGEST_MONTHS = 12;

/** @param until the last day of an open access, or null while it is closed */
type AuditorFormProps = { readonly personId: string; readonly name: string; readonly until: string | null; onClose(): void };

/** Opens the access until a day, or closes it at once. */
export function AuditorForm({ personId, name, until, onClose }: AuditorFormProps) {
  const words = text.access;
  const today = toDay(Date.now());
  const action = useAction();
  const dayProblem = (day: string) => (day <= today ? text.problem.dateFuture : day > addMonths(today, LONGEST_MONTHS) ? text.problem.dateYear : undefined);

  async function admit(day: string | null) {
    await recordAtOnce('PUT', itemPath(`${API.access}/auditors`, personId), access, { until: day });
    say(day ? words.opened : words.closedNow);
  }

  return (
    <>
      <InlineForm<string> initial={until ?? addMonths(today, USUAL_MONTHS)} action={until ? text.common.save : words.save} check={dayProblem} onSave={admit} onClose={onClose}>
        {(day, set, problem) => <DayField label={`${name}. ${words.until}`} value={day} problem={problem} onChange={set} />}
      </InlineForm>
      {until && (
        <button type="button" class="link quiet" disabled={action.busy} onClick={() => void action.run(async () => void (await admit(null), onClose()))}>
          {words.close}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </>
  );
}
