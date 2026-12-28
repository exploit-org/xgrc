import type { PersonDetail } from '../../model/api.gen.ts';
import { changePerson } from '../../service/people.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { DayField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

/** @param busy whether the person still looks after something */
type LeaveFormProps = { readonly person: PersonDetail; readonly busy: boolean; onClose(): void };

export function LeaveForm({ person, busy, onClose }: LeaveFormProps) {
  const words = text.people.actions;
  const today = toDay(Date.now());

  function problemOf(day: string): string | undefined {
    if (day === '') return text.problem.required;

    return day > today ? text.problem.datePast : undefined;
  }

  return (
    <InlineForm initial={today} action={words.leaveSave} check={problemOf} onSave={(day, reason) => changePerson(person, { leftOn: day, reason })} onClose={onClose}>
      {(day, set, problem) => (
        <>
          <DayField label={words.leaveDay} value={day} problem={problem} onChange={set} />
          {busy && <p class="hint">{words.leaveBusy}</p>}
        </>
      )}
    </InlineForm>
  );
}
