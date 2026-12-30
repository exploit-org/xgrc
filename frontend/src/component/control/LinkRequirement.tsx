import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { framework, requirementSummary, type ControlDetail } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { LinkForm } from '../framework/LinkForm.tsx';
import { SelectField } from '../form/Fields.tsx';
import { Picker } from '../form/Picker.tsx';

const FRAMEWORKS = array(framework);
const REQUIREMENTS = array(requirementSummary);

/** The same link from the other side: this control stands behind another requirement. */
export function LinkRequirement({ control: { summary, requirements, drafts }, onClose }: { readonly control: ControlDetail; onClose(): void }) {
  const words = text.control;
  const used = (useResource(API.frameworks, FRAMEWORKS).data ?? []).filter(({ inUse }) => inUse);
  const [picked, setPicked] = useState<string | null>(null);
  const frameworkId = picked ?? used[0]?.id ?? null;
  const all = useResource(frameworkId === null ? null : itemPath(API.requirements, frameworkId), REQUIREMENTS).data ?? [];
  const [query, setQuery] = useState('');
  const [requirementId, setRequirementId] = useState<string | null>(null);
  const isHere = (item: { readonly frameworkId: string; readonly requirementId: string | null }, id: string | null) => item.frameworkId === frameworkId && item.requirementId === id;
  const free = all.filter(({ id }) => !requirements.some((item) => isHere(item, id)));
  const draft = drafts.find((item) => isHere(item, requirementId));

  function write(next: string) {
    setQuery(next);
    setRequirementId(null);
  }

  return (
    <LinkForm
      chosen={frameworkId === null || requirementId === null ? null : { frameworkId, requirementId, controlId: summary.id, linkRevision: 0, draftRevision: draft?.revision ?? 0 }}
      picker={
        <>
          <SelectField
            label={words.framework}
            value={frameworkId ?? ''}
            options={used.map(({ id, name }) => [id, name])}
            onChange={(next) => {
              setPicked(next);
              write('');
            }}
          />
          <Picker
            label={words.requirement}
            items={free.map(({ id, summary: name }) => ({ id, name: `${id} ${name}`, detail: '' }))}
            value={query}
            onWrite={write}
            onChoose={({ id, name }) => {
              setQuery(name);
              setRequirementId(id);
            }}
          />
        </>
      }
      onClose={onClose}
    />
  );
}
