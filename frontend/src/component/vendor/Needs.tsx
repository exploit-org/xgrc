import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { VendorDetail, VendorDocument, VendorNeed } from '../../model/api.gen.ts';
import { changeVendor } from '../../service/vendors.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { COLOR_OF } from '../../util/square.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { Place, StoredFile } from '../common/Content.tsx';
import { Box } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { FormFailure } from '../form/Form.tsx';
import { AgreementForm, FallbackForm, ReportForm, ReviewForm, type NeedFormProps } from './NeedForms.tsx';

type Kind = VendorNeed['kind'];

const FORMS: Partial<Record<Kind, (props: NeedFormProps) => ComponentChildren>> = { AGREEMENT: AgreementForm, REPORT: ReportForm, FALLBACK: FallbackForm, REVIEW: ReviewForm };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What this vendor owes the company. Something that is not needed for it stays readable, but asks for nothing. */
export function Needs({ vendor, mayChange }: { readonly vendor: VendorDetail; readonly mayChange: boolean }) {
  const [open, setOpen] = useState<Kind | null>(null);
  const Form = open ? FORMS[open] : undefined;

  return (
    <ul class="lines" aria-label={text.vendors.required}>
      {vendor.summary.needs.map((need) => (
        <li key={need.kind}>
          <NeedLine need={need} vendor={vendor} mayChange={mayChange} open={open === need.kind} onOpen={() => setOpen(open === need.kind ? null : need.kind)} />
          {open === need.kind && Form && (
            <Box>
              <Form vendor={vendor} onClose={() => setOpen(null)} />
            </Box>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The signed agreement, or the newest report. */
function documentOf(kind: Kind, { state: { agreement, assurances } }: VendorDetail): Pick<VendorDocument, 'location' | 'file'> | null {
  if (kind === 'AGREEMENT') return agreement;

  return kind === 'REPORT' ? (assurances[0]?.proof ?? null) : null;
}

type NeedLineProps = { readonly need: VendorNeed; readonly vendor: VendorDetail; readonly mayChange: boolean; readonly open: boolean; onOpen(): void };

function NeedLine({ need: { kind, status, detail }, vendor, mayChange, open, onOpen }: NeedLineProps) {
  const words = text.vendors;
  const lead = useLead();
  const action = useAction();
  const missing = status === 'BROKEN';
  const document = documentOf(kind, vendor);
  const known = detail && (DAY.test(detail) ? formatDay(detail) : detail);

  function describe(): string {
    if (status === 'NOT_APPLICABLE') return words.notNeeded;
    if (missing) return words.missing[kind];

    return [words.done[kind], known].filter(Boolean).join(', ');
  }

  return (
    <div class="line" data-faded={status === 'NOT_APPLICABLE' || undefined}>
      <span class="line-start">
        <Mark color={COLOR_OF[status]} />
      </span>
      <span class="line-title">{words.needs[kind]}</span>
      <span class="line-detail">
        {describe()}
        {document?.file && (
          <div>
            <StoredFile file={document.file} />
          </div>
        )}
        {document?.location && (
          <div>
            <Place location={document.location} />
          </div>
        )}
        <FormFailure failure={action.failure} />
      </span>
      <span class="line-end">
        {kind === 'APPROVAL' && missing && lead && (
          <button type="button" class="button small" disabled={action.busy} onClick={() => void action.run(async () => void (await changeVendor(vendor, { approve: true })))}>
            {words.approve}
          </button>
        )}
        {FORMS[kind] && mayChange && (
          <button type="button" class={missing ? 'button small' : 'link quiet'} aria-expanded={open} onClick={onOpen}>
            {missing ? words.write : text.common.change}
            <span class="visually-hidden"> {words.needs[kind]}</span>
          </button>
        )}
      </span>
    </div>
  );
}
