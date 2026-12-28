import type { ComponentChildren } from 'preact';
import { text } from '../../text/text.ts';
import { AreaField } from './Fields.tsx';
import { InlineForm } from './InlineForm.tsx';

type ReasonFormProps = { readonly label: ComponentChildren; readonly action?: string; readonly placeholder?: string; onReason(reason: string): Promise<unknown>; onClose?(): void };

/** One question before something that needs a reason. */
export function ReasonForm({ label, action, placeholder, onReason, onClose }: ReasonFormProps) {
  return (
    <InlineForm initial="" action={action} check={(reason) => (reason.trim() === '' ? text.problem.required : undefined)} onSave={(reason) => onReason(reason.trim())} onClose={onClose}>
      {(reason, set, problem) => <AreaField label={label} value={reason} placeholder={placeholder} problem={problem} onChange={set} />}
    </InlineForm>
  );
}
