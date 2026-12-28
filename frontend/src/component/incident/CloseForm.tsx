import type { IncidentDetail } from '../../model/api.gen.ts';
import { actOn, useEditing } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { partToEdit } from '../../util/incident.ts';
import { InlineForm } from '../form/InlineForm.tsx';

/** The end of an incident, or what is missing before it. Every missing thing leads to its field. */
export function CloseForm({ incident, onClose }: { readonly incident: IncidentDetail; onClose?(): void }) {
  const words = text.incident;
  const { edit } = useEditing();
  const { missingToClose, duties, revision } = incident;

  if (missingToClose.length > 0)
    return (
      <>
        <p>
          <b>{words.stillMissing}</b>
        </p>
        <ul class="bullets">
          {missingToClose.map((missing) => (
            <li key={missing}>
              <button type="button" class="link" onClick={() => edit(partToEdit(missing, duties))}>
                {words.missing[missing]}
              </button>
            </li>
          ))}
        </ul>
      </>
    );

  return (
    <InlineForm initial={null} action={words.close} onSave={(_none, reason) => actOn(incident, 'closing', { revision, reason })} onClose={onClose}>
      {() => null}
    </InlineForm>
  );
}
