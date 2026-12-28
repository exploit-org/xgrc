import type { Owner, OwnerInput } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { InlineForm } from './InlineForm.tsx';
import { PersonField, toInput } from './PersonField.tsx';

const NOBODY: OwnerInput = { personId: null, name: '' };

type OwnerFormProps = {
  readonly owner: Owner | null;
  readonly label?: string;
  /** Something that always has an owner. */
  readonly needed?: boolean;
  /** @param owner null for nobody */
  onSave(owner: OwnerInput | null): Promise<unknown>;
  onClose(): void;
};

/** One owner, a person or a team. An empty field means nobody. */
export function OwnerForm({ owner, label = text.common.owner, needed = false, onSave, onClose }: OwnerFormProps) {
  return (
    <InlineForm initial={owner ? toInput(owner) : NOBODY} check={({ name }) => (needed && name.trim() === '' ? text.problem.required : undefined)} onSave={(next) => onSave(next.name.trim() === '' ? null : next)} onClose={onClose}>
      {(value, set, problem) => <PersonField label={label} value={value} problem={problem} onChange={set} />}
    </InlineForm>
  );
}
