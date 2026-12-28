import { API } from '../../constant/api.ts';
import { taskDetail, type Task } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { addMonths, toDay } from '../../util/calendar.ts';
import { itemPath } from '../../util/path.ts';
import { hasProof, NOTHING_ATTACHED, toProofs } from '../../util/proof.ts';
import { toRestores, type RestoreDraft } from '../../util/restore.ts';
import { useResource } from '../../util/useResource.ts';
import { AreaField, DayField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { RestoreFields } from '../recovery/RestoreFields.tsx';
import { ProofsField } from '../form/ProofsField.tsx';

const RESTORE_TEST = 'restore-test';
/** Long enough to see whether the same thing happens again. */
const USUAL_CHECK_MONTHS = 1;

/** The result of a task. One that is done once has no next day, and a correction can have a day for a second look. */
export function ResultForm({ task, onClose }: { readonly task: Task; onClose?(): void }) {
  const words = text.task;
  const today = toDay(Date.now());
  const { intervalMonths, incident } = task;
  const latest = intervalMonths === null ? null : addMonths(today, intervalMonths);
  const isRestore = task.topic === RESTORE_TEST;
  const targets = useResource(isRestore ? itemPath(API.tasks, task.id) : null, taskDetail).data?.restoreTargets ?? [];
  const restoreProblem = (drafts: readonly RestoreDraft[]) => (isRestore && toRestores(drafts) === null ? text.restore.needed : undefined);
  const nextProblem = (day: string) => (latest === null ? undefined : day <= today ? text.problem.dateFuture : day > latest ? words.tooLate : undefined);
  const checkProblem = (day: string) => (day !== '' && day <= today ? text.problem.dateFuture : undefined);

  return (
    <InlineForm
      initial={{ result: '', attached: NOTHING_ATTACHED, restores: [] as readonly RestoreDraft[], nextBy: latest ?? '', checkOn: incident ? addMonths(today, USUAL_CHECK_MONTHS) : '' }}
      action={words.record}
      check={({ result, attached, nextBy, checkOn, restores }) => (result.trim() === '' || !hasProof(attached) ? text.problem.required : (restoreProblem(restores) ?? nextProblem(nextBy) ?? checkProblem(checkOn)))}
      onSave={({ result, attached, nextBy, checkOn, restores }) =>
        record('POST', itemPath(API.tasks, task.id, 'completions'), taskDetail, { revision: task.revision, result: result.trim(), proofs: toProofs(attached), nextBy: nextBy || null, checkOn: checkOn || null, restores: toRestores(restores) ?? [] })
      }
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          {isRestore && <RestoreFields targets={targets} value={value.restores} problem={problem && restoreProblem(value.restores)} onChange={(restores) => set({ ...value, restores })} />}
          <AreaField label={words.result} placeholder={words.resultHint} value={value.result} problem={value.result.trim() === '' ? problem : undefined} onChange={(result) => set({ ...value, result })} />
          <ProofsField label={words.where} value={value.attached} problem={problem && !hasProof(value.attached) ? text.file.needed : undefined} onChange={(attached) => set({ ...value, attached })} />
          {latest !== null && <DayField label={words.nextBy} value={value.nextBy} problem={nextProblem(value.nextBy)} onChange={(nextBy) => set({ ...value, nextBy })} />}
          {incident && <DayField label={text.correction.checkOn} hint={text.correction.checkOnHint} value={value.checkOn} problem={checkProblem(value.checkOn)} onChange={(checkOn) => set({ ...value, checkOn })} />}
        </>
      )}
    </InlineForm>
  );
}
