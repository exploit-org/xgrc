import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { controlSummary, type Duty, type VendorDetail } from '../../model/api.gen.ts';
import { changeVendor, toAssuranceInput } from '../../service/vendors.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { COLOR_OF, type SquareColor } from '../../util/square.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from '../common/Link.tsx';
import { Box } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { AreaField, SelectField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

const CONTROLS = array(controlSummary);
const NOT_FOR_US = 'not-for-us';

/** A report of a vendor only counts together with the part that it leaves to the customer. */
export function Duties({ vendor, mayChange }: { readonly vendor: VendorDetail; readonly mayChange: boolean }) {
  const words = text.vendors;
  const office = useOffice();
  const controls = useResource(office ? API.controls : null, CONTROLS).data ?? [];
  const [open, setOpen] = useState<string | null>(null);
  const duties = dutiesOf(vendor);

  return (
    <ul class="lines" aria-label={words.duties}>
      {duties.map((duty) => {
        const control = controls.find(({ id }) => id === duty.controlId);
        const color: SquareColor = control ? COLOR_OF[control.status] : duty.notForUs ? 'empty' : duty.taskId ? 'ok' : 'none';

        return (
          <li key={duty.text}>
            <div class="line">
              <span class="line-start">
                <Mark color={color} />
              </span>
              <span class="line-title">{duty.text}</span>
              <span class="line-detail">
                {control && <Link to={pathOf('controls', { id: control.id })}>{words.dutyControl(control.title)}</Link>}
                {duty.taskId && <Link to={pathOf('tasks', { id: duty.taskId })}>{words.dutyTask(duty.taskId)}</Link>}
                {duty.notForUs && words.dutyNotForUs(duty.notForUs)}
                {!duty.controlId && !duty.taskId && !duty.notForUs && words.dutyOpen}
              </span>
              <span class="line-end">
                {mayChange && office && (
                  <button type="button" class="link quiet" aria-expanded={open === duty.text} onClick={() => setOpen(open === duty.text ? null : duty.text)}>
                    {text.common.change}
                    <span class="visually-hidden"> {duty.text}</span>
                  </button>
                )}
              </span>
            </div>
            {open === duty.text && (
              <Box>
                <DutyForm vendor={vendor} duty={duty} controls={controls.map(({ id, title }) => [id, title] as const)} onClose={() => setOpen(null)} />
              </Box>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function dutiesOf({ state }: VendorDetail): readonly Duty[] {
  return state.assurances.flatMap(({ reading }) => reading?.duties ?? []);
}

type DutyFormProps = { readonly vendor: VendorDetail; readonly duty: Duty; readonly controls: readonly (readonly [string, string])[]; onClose(): void };

function DutyForm({ vendor, duty, controls, onClose }: DutyFormProps) {
  const words = text.vendors;
  const save = ({ how, reason }: { readonly how: string; readonly reason: string }) => {
    const changed: Duty = how === NOT_FOR_US ? { text: duty.text, controlId: null, taskId: null, notForUs: reason.trim() } : { text: duty.text, controlId: how, taskId: null, notForUs: null };
    const assurances = vendor.state.assurances.map(toAssuranceInput).map((assurance) => ({ ...assurance, reading: assurance.reading && { ...assurance.reading, duties: assurance.reading.duties.map((item) => (item.text === duty.text ? changed : item)) } }));

    return changeVendor(vendor, { assurances });
  };

  return (
    <InlineForm
      initial={{ how: duty.notForUs ? NOT_FOR_US : (duty.controlId ?? ''), reason: duty.notForUs ?? '' }}
      check={({ how, reason }) => (how === '' ? text.problem.choose : how === NOT_FOR_US && reason.trim() === '' ? text.problem.required : undefined)}
      onSave={save}
      onClose={onClose}
    >
      {({ how, reason }, set, problem) => (
        <>
          <SelectField label={words.dutyHow} value={how} empty={text.common.choose} problem={how === '' ? problem : undefined} options={[[NOT_FOR_US, words.dutyNothing], ...controls]} onChange={(next) => set({ how: next, reason })} />
          {how === NOT_FOR_US && <AreaField label={words.dutyWhy} value={reason} problem={problem} onChange={(next) => set({ how, reason: next })} />}
        </>
      )}
    </InlineForm>
  );
}
