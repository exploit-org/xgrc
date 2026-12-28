import type { SystemDetail } from '../../model/api.gen.ts';
import { changeSystem } from '../../service/systems.ts';
import { useLead, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { formatSpan } from '../../util/span.ts';
import { FromArea } from '../area/FromArea.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { AreaField, TextField, YesNo } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { DataChecks } from '../data/DataChecks.tsx';
import { DataTags } from '../data/DataTags.tsx';
import { OwnerForm } from '../form/OwnerForm.tsx';
import { ImportanceFact } from './ImportanceFact.tsx';

/** The answers about a system. Each one changes in its place. */
export function SystemFacts({ system }: { readonly system: SystemDetail }) {
  const words = text.assets.system;
  const office = useOffice();
  const { state, summary, importance } = system;
  const mayChange = useLead();

  return (
    <Facts>
      <Fact name={words.purpose} edit={mayChange && ((close) => <TextForm label={words.purpose} value={state.purpose ?? ''} onSave={(purpose) => changeSystem(system, { purpose: purpose || null })} onClose={close} />)}>
        {state.purpose ?? <span class="dim">{words.noPurpose}</span>}
      </Fact>
      <Fact name={text.common.owner} edit={mayChange && ((close) => <OwnerForm owner={state.owner} needed onSave={(owner) => changeSystem(system, { owner: owner! })} onClose={close} />)}>
        <OwnerName owner={summary.owner} asked={summary.ownOwner !== null} /> {!summary.ownOwner && <FromArea areaId="technology" />}
      </Fact>
      {(mayChange || state.operator) && (
        <Fact name={words.operator} edit={mayChange && ((close) => <OwnerForm owner={state.operator} label={words.operator} onSave={(operator) => changeSystem(system, { operator })} onClose={close} />)}>
          {state.operator ? <OwnerName owner={state.operator} /> : <span class="dim">{words.operatedByOwner}</span>}
        </Fact>
      )}
      <ImportanceFact value={importance} mayChange={mayChange} harmAfter={state.impact ? formatSpan(state.impact.mtdMinutes) : undefined} onChange={(override, reason) => changeSystem(system, { override, reason })} />
      <Fact
        name={words.data}
        edit={
          mayChange &&
          ((close) => (
            <InlineForm initial={state.data} onSave={(data, reason) => changeSystem(system, { data, reason })} onClose={close}>
              {(data, set) => <DataChecks label={text.assets.newSystemPage.data} value={data} onChange={set} />}
            </InlineForm>
          ))
        }
      >
        <DataTags data={system.summary.data} />
      </Fact>
      {office && (
        <Fact name={words.audited} edit={mayChange && ((close) => <AuditedForm system={system} onClose={close} />)}>
          {state.audited ? text.common.yes : words.auditedNo(state.notAuditedReason ?? '')}
        </Fact>
      )}
    </Facts>
  );
}

export function TextForm({ label, value, onSave, onClose }: { readonly label: string; readonly value: string; onSave(value: string): Promise<unknown>; onClose(): void }) {
  return (
    <InlineForm initial={value} onSave={(next) => onSave(next.trim())} onClose={onClose}>
      {(next, set) => <TextField label={label} value={next} onChange={set} />}
    </InlineForm>
  );
}

function AuditedForm({ system, onClose }: { readonly system: SystemDetail; onClose(): void }) {
  const { audited, notAuditedReason } = system.state;

  return (
    <InlineForm
      initial={{ audited, reason: notAuditedReason ?? '' }}
      check={(value) => (value.audited || value.reason.trim() ? undefined : text.problem.required)}
      onSave={(value) => changeSystem(system, { audited: value.audited, notAuditedReason: value.audited ? null : value.reason.trim() })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <YesNo label={text.assets.system.audited} value={value.audited} onChange={(next) => set({ ...value, audited: next })} />
          {!value.audited && <AreaField label={text.common.why} value={value.reason} problem={problem} onChange={(reason) => set({ ...value, reason })} />}
        </>
      )}
    </InlineForm>
  );
}
