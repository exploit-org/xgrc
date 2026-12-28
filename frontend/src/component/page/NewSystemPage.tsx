import { API } from '../../constant/api.ts';
import { MAX_NAME_LENGTH } from '../../constant/register.ts';
import { systems as systemsSchema, systemDetail, type NewSystem } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { text } from '../../text/text.ts';
import { isUntouched, NO_ANSWERS, openQuestions, toImpact, type ImpactDraft } from '../../util/impact.ts';
import { pathOf } from '../../util/route.ts';
import { useForm } from '../../util/useForm.ts';
import { useResource } from '../../util/useResource.ts';
import { PageTop } from '../common/PageTop.tsx';
import { TextField } from '../form/Fields.tsx';
import { DataChecks } from '../data/DataChecks.tsx';
import { Form } from '../form/Form.tsx';
import { ManyOf } from '../form/ManyOf.tsx';
import { ImpactFields } from '../recovery/ImpactFields.tsx';
import { PersonField } from '../form/PersonField.tsx';

type Answers = Pick<NewSystem, 'name' | 'owner' | 'data' | 'needs'> & { readonly impact: ImpactDraft };

/** Name, owner and data, five questions about an outage, and then straight to what belongs to the system. */
export function NewSystemPage({ name }: { readonly name: string }) {
  const words = text.assets.newSystemPage;
  const systems = useResource(API.systems, systemsSchema).data?.systems ?? [];
  const nameProblem = (value: string) => {
    if (value.trim() === '') return text.problem.required;
    if (value.length > MAX_NAME_LENGTH) return text.problem.tooLong(MAX_NAME_LENGTH);

    return systems.some((system) => system.name.toLowerCase() === value.trim().toLowerCase()) ? text.problem.idTaken : undefined;
  };
  const form = useForm<Answers>({
    name: 'new-system',
    initial: { revision: 0, by: '', value: { name, owner: { personId: null, name: '' }, data: [], needs: [], impact: NO_ANSWERS } },
    check: (value) => {
      const missing = nameProblem(value.name);

      return { ...(missing && { name: missing }), ...(!value.owner?.name.trim() && { owner: text.problem.required }), ...(isHalf(value.impact) && { impact: text.problem.choose }) };
    },
    save: async (value) => {
      const system = await record('POST', API.systems, systemDetail, { ...value, impact: toImpact(value.impact), name: value.name.trim(), purpose: null, operator: null, override: null, vendors: [], audited: true, notAuditedReason: null, assetIds: [], keepAdding: false });

      // Whoever gave the answers and looks after it needs a second person, and until then there is no system.
      if (system) openPage('systems', { id: system.id, part: 'add', tab: name ? 'suggested' : '' });
      else openPage('approvals');
    },
    onCancel: () => openPage('assets')
  });
  const { value, problems, set } = form;

  return (
    <>
      <PageTop title={words.title} crumbs={[[text.assets.title, pathOf('assets')]]} here={words.title} />
      <Form form={form} action={words.next}>
        <TextField label={words.name} placeholder={words.nameHint} value={value.name} problem={problems.name} onChange={(next) => set({ name: next })} />
        <PersonField label={text.owner.who} value={value.owner} problem={problems.owner} own={words.ownOwner} onChange={(owner) => set({ owner })} />
        <DataChecks label={words.data} value={value.data} onChange={(data) => set({ data })} />
        <h2>{text.recovery.title}</h2>
        <ImpactFields value={value.impact} tried={problems.impact !== undefined} onChange={(impact) => set({ impact })} />
        {systems.length > 0 && <ManyOf label={text.recovery.needsAsk} items={systems} value={value.needs} onChange={(needs) => set({ needs })} />}
      </Form>
    </>
  );
}

/** Somebody can answer later, but not halfway. */
function isHalf(draft: ImpactDraft): boolean {
  return !isUntouched(draft) && openQuestions(draft).length > 0;
}
