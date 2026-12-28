import type { IncidentDetail } from '../../model/api.gen.ts';
import { changeIncident } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { AreaField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

/** Why it happened and what the team takes from it. A cause that nobody finds is an answer too. */
export function CauseForm({ incident, onClose }: { readonly incident: IncidentDetail; onClose?(): void }) {
  const words = text.incident;
  const { cause, causeUnknown, lessons } = incident;

  return (
    <InlineForm
      initial={{ cause: cause?.text ?? '', causeUnknown, lessons: lessons?.text ?? '' }}
      onSave={(value) => changeIncident(incident, { cause: value.causeUnknown ? null : value.cause.trim() || null, causeUnknown: value.causeUnknown, lessons: value.lessons.trim() || null })}
      onClose={onClose}
    >
      {(value, set) => (
        <>
          {!value.causeUnknown && <AreaField label={words.cause} placeholder={words.causeHint} value={value.cause} onChange={(next) => set({ ...value, cause: next })} />}
          <label class="check">
            <input type="checkbox" checked={value.causeUnknown} onChange={() => set({ ...value, causeUnknown: !value.causeUnknown })} />
            <span>{words.causeUnknown}</span>
          </label>
          <AreaField label={words.lessons} placeholder={words.lessonsHint} value={value.lessons} onChange={(next) => set({ ...value, lessons: next })} />
        </>
      )}
    </InlineForm>
  );
}
