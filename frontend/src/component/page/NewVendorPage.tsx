import { API } from '../../constant/api.ts';
import { systems as systemsSchema, vendorDetail, vendorSuggestion, vendorSummary, type NewVendor, type VendorSuggestion } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { checks, problemsOf } from '../../util/check.ts';
import { toDay } from '../../util/calendar.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useForm } from '../../util/useForm.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { TextField, YesNo } from '../form/Fields.tsx';
import { DataChecks } from '../data/DataChecks.tsx';
import { MultiPicker } from '../form/MultiPicker.tsx';
import { Form } from '../form/Form.tsx';
import { PersonField } from '../form/PersonField.tsx';

const VENDORS = array(vendorSummary);
const SUGGESTIONS = array(vendorSuggestion);

type Answers = Pick<NewVendor, 'name' | 'purpose' | 'owner' | 'data' | 'stops'> & { readonly canChange: boolean | null };

/** Six answers. The page of the vendor then shows what it needs because of them. */
export function NewVendorPage({ suggestionId }: { readonly suggestionId: string }) {
  const suggestions = useResource(suggestionId ? API.vendorSuggestions : null, SUGGESTIONS);

  if (!suggestionId) return <VendorForm suggestion={null} />;

  return <Answer state={suggestions}>{(all) => <VendorForm suggestion={all.find(({ id }) => id === suggestionId) ?? null} />}</Answer>;
}

/** @param suggestion a company that a source has found. It fills in only what the source knows */
function VendorForm({ suggestion }: { readonly suggestion: VendorSuggestion | null }) {
  const words = text.vendors.newVendor;
  const myself = useMyself();
  const systems = useResource(API.systems, systemsSchema).data?.systems ?? [];
  const vendors = useResource(API.vendors, VENDORS).data ?? [];
  const check = checks(text.problem, toDay(Date.now()));
  const isKnown = (name: string) => vendors.some((vendor) => vendor.name.toLowerCase() === name.trim().toLowerCase());
  const form = useForm<Answers>({
    name: `new-vendor/${suggestion?.id ?? ''}`,
    initial: { revision: 0, by: '', value: { name: suggestion?.name ?? '', purpose: '', owner: myself, data: [], stops: [], canChange: suggestion?.canChange || null } },
    check: ({ name, purpose, owner, canChange }) => problemsOf({ name: check.name(name) ?? (isKnown(name) ? text.problem.idTaken : undefined), purpose: check.text(purpose), owner: check.name(owner?.name ?? ''), canChange: check.chosen(canChange) }),
    save: async ({ name, purpose, canChange, ...answers }) => {
      const vendor = await record('POST', API.vendors, vendorDetail, {
        ...answers,
        name: name.trim(),
        purpose: purpose.trim(),
        canChange: canChange === true,
        override: null,
        usedSince: null,
        agreement: null,
        assurances: [],
        fallback: null,
        subservice: false,
        approve: true
      });

      if (vendor) openPage('vendors', { id: vendor.summary.id });
      else openPage('approvals');
    },
    onCancel: () => openPage('assets', { tab: 'vendors' })
  });
  const { value, problems, set } = form;

  return (
    <>
      <PageTop title={words.title} crumbs={[[text.assets.tabs.vendors, pathOf('assets', { tab: 'vendors' })]]} here={words.title} lead={suggestion?.reason} />
      <Form form={form} action={words.save}>
        <TextField label={words.name} placeholder={words.nameHint} value={value.name} problem={problems.name} onChange={(name) => set({ name })} />
        <TextField label={words.purpose} value={value.purpose} problem={problems.purpose} onChange={(purpose) => set({ purpose })} />
        <DataChecks label={words.data} value={value.data} onChange={(data) => set({ data })} />
        <YesNo label={words.canChange} value={value.canChange} problem={problems.canChange} onChange={(canChange) => set({ canChange })} />
        <MultiPicker label={words.stops} items={systems} value={value.stops} onChange={(stops) => set({ stops })} />
        <PersonField label={text.owner.who} value={value.owner} problem={problems.owner} onChange={(owner) => set({ owner })} />
      </Form>
    </>
  );
}
