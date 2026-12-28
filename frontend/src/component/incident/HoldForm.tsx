import { text } from '../../text/text.ts';
import { TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

/** One person can stop the deletion at once. Ending it takes two. */
export function HoldForm({ onSave, onClose }: { onSave(name: string): Promise<unknown>; onClose(): void }) {
  const words = text.rules;

  return (
    <InlineForm initial="" action={words.addHold} check={(name) => (name.trim() === '' ? text.problem.required : undefined)} onSave={(name) => onSave(name.trim())} onClose={onClose}>
      {(name, set, problem) => <TextField label={words.holdName} placeholder={words.holdHint} value={name} problem={problem} onChange={set} />}
    </InlineForm>
  );
}
