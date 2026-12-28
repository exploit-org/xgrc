import { API } from '../../constant/api.ts';
import { controlSummary, type LinksInput, type RequirementDetail } from '../../model/api.gen.ts';
import { saveLinks } from '../../service/requirements.ts';
import { text } from '../../text/text.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { AreaField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { PickControls } from '../control/PickControls.tsx';

const CONTROLS = array(controlSummary);

/** The company can know better than the catalog what covers a requirement. It has to say why. */
export function LinksForm({ detail: { frameworkId, requirement, revision, links }, onClose }: { readonly detail: RequirementDetail; onClose(): void }) {
  const words = text.requirement;
  const controls = useResource(API.controls, CONTROLS).data ?? [];
  const initial: Pick<LinksInput, 'links' | 'reason'> = { links: links.map(({ control, needed }) => ({ controlId: control.id, needed })), reason: '' };

  return (
    <InlineForm
      initial={initial}
      check={({ links: chosen, reason }) => (chosen.length === 0 ? text.problem.choose : reason.trim() === '' ? text.problem.required : undefined)}
      onSave={({ links: chosen, reason }) => saveLinks(frameworkId, requirement.id, { revision, links: chosen, reason: reason.trim() })}
      onClose={onClose}
    >
      {({ links: chosen, reason }, set, problem) => (
        <>
          <PickControls
            controls={controls}
            chosen={chosen.map(({ controlId, needed }) => ({ controlId, main: needed }))}
            mainLabel={words.needed}
            otherLabel={words.helps}
            onChange={(next) => set({ links: next.map(({ controlId, main }) => ({ controlId, needed: main })), reason })}
          />
          <AreaField label={text.common.why} value={reason} problem={problem} onChange={(next) => set({ links: chosen, reason: next })} />
        </>
      )}
    </InlineForm>
  );
}
