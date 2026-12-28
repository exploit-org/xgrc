import { useEffect, useRef } from 'preact/hooks';
import type { PolicyDetail } from '../../../model/api.gen.ts';
import { openPage } from '../../../service/pages.ts';
import { submitDraft } from '../../../service/policies.ts';
import { say } from '../../../service/toast.ts';
import { text } from '../../../text/text.ts';
import { changesBetween } from '../../../util/policy-changes.ts';
import { toDraft } from '../../../util/policy-editor.ts';
import { useAction } from '../../../util/useAction.ts';
import { PolicyChanges } from '../PolicyChanges.tsx';
import { FormFailure } from '../../form/Form.tsx';
import { TextField } from '../../form/Fields.tsx';
import type { Draft } from './useDraft.ts';

type ReviewStepProps = {
  readonly policy: PolicyDetail;
  readonly draft: Draft;
  /** What still stops the approval, in words, or null. */
  readonly problem: string | null;
  onBack(): void;
};

/** What differs from the version in effect, and then the way to a second person. */
export function ReviewStep({ policy: { id, versions }, draft, problem, onBack }: ReviewStepProps) {
  const words = text.policyEditor;
  const { value, set, flush, conflict } = draft;
  const action = useAction();
  const before = versions[0]?.text ?? null;
  const after = toDraft(value).text;
  const isSameText = before !== null && changesBetween(before, after).length === 0;
  const fields = useRef<HTMLDivElement>(null);
  const missing = value.changeSummary.trim() === '';

  // Somebody who came here with the keyboard goes on with it.
  useEffect(() => fields.current?.querySelector('input')?.focus({ preventScroll: true }), []);

  function send() {
    void action.run(async () => {
      const revision = await flush();

      if (revision === null) return;

      await submitDraft(id, revision);
      say(text.policies.sent);
      openPage('policies', { id });
    });
  }

  return (
    <div class="review-step">
      {before ? isSameText ? <p class="empty">{words.noChanges}</p> : <PolicyChanges before={before} after={after} summary="" /> : <p>{text.policies.firstText}</p>}
      <div ref={fields} class="fields">
        <TextField label={text.policyForm.changeWhy} placeholder={text.policyForm.changeWhyHint} value={value.changeSummary} onChange={(changeSummary) => set((current) => ({ ...current, changeSummary }), 'summary')} />
        {problem && <p class="open-question">{problem}</p>}
        <div class="foot">
          <button type="button" class="button button-main" disabled={[action.busy, missing, problem !== null, conflict !== null].includes(true)} onClick={send}>
            {text.policies.send}
          </button>
          <button type="button" class="button" onClick={onBack}>
            {words.back}
          </button>
        </div>
        <FormFailure failure={action.failure} />
      </div>
    </div>
  );
}
