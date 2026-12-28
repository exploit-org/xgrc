import type { TargetedKeyboardEvent } from 'preact';
import type { IncidentDetail } from '../../model/api.gen.ts';
import { actOn } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { hasProof, NOTHING_ATTACHED, toProofs, type Attached } from '../../util/proof.ts';
import { problemsOf } from '../../util/check.ts';
import { useForm } from '../../util/useForm.ts';
import { BusyLabel } from '../common/BusyLabel.tsx';
import { AreaField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ProofsField } from '../form/ProofsField.tsx';

type Input = { readonly note: string; readonly attached: Attached };

const EMPTY: Input = { note: '', attached: NOTHING_ATTACHED };

/** A line of the log, written while the work goes on. After every note it starts again. */
export function NoteForm({ incident }: { readonly incident: IncidentDetail }) {
  const written = incident.timeline.filter(({ kind }) => kind === 'NOTE').length;

  return <NewNote key={written} incident={incident} />;
}

/** It survives a new sign-in in the middle of the night. */
function NewNote({ incident }: { readonly incident: IncidentDetail }) {
  const words = text.incident;
  const form = useForm<Input>({
    name: `incident-note/${incident.summary.id}`,
    initial: { revision: 0, by: '', value: EMPTY },
    check: ({ note, attached }) => problemsOf({ note: note.trim() === '' && !hasProof(attached) ? text.problem.required : undefined }),
    async save({ note, attached }) {
      await actOn(incident, 'notes', { text: note.trim() || null, proofs: toProofs(attached) });
    },
    onCancel: () => {}
  });
  const { value, problems, busy, failure, set } = form;

  function sendWithKeys(event: TargetedKeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) event.currentTarget.requestSubmit();
  }

  return (
    <form
      class="form note-form"
      noValidate
      onKeyDown={sendWithKeys}
      onSubmit={(event) => {
        event.preventDefault();
        form.submit();
      }}
    >
      <AreaField label={words.note} placeholder={words.noteHint} value={value.note} problem={problems.note} onChange={(note) => set({ note })} />
      <ProofsField label={<span class="visually-hidden">{text.file.label}</span>} value={value.attached} links={false} onChange={(attached) => set({ attached })} />
      <FormFailure failure={failure} />
      <div class="foot">
        <button type="submit" class="button" disabled={busy}>
          <BusyLabel busy={busy} idle={words.noteSave} active={text.common.saving} />
        </button>
      </div>
    </form>
  );
}
