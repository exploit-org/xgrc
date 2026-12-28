import { API } from '../../constant/api.ts';
import { personSummary, type Computer } from '../../model/api.gen.ts';
import { addComputer, changeComputer } from '../../service/computers.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import type { ComputerState, Laptop } from '../../util/computer.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { DayField, TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { PersonPicker } from '../form/PersonPicker.tsx';

const PEOPLE = array(personSummary);

type StepFormProps = { readonly laptop: Laptop; readonly state: ComputerState; onClose(): void };

/** A laptop that only a tool knows gets its first record here. */
export function StepForm({ laptop: { record, read }, state, onClose }: StepFormProps) {
  const known = { model: read?.model ?? '', serialNumber: read?.serialNumber ?? '' };
  const isReturn = state === 'holderLeft' || state === 'assigned';

  if (record) return isReturn || state === 'toWipe' ? <DayForm computer={record} state={state} onClose={onClose} /> : <HandOutForm action={state} onSave={(holder) => changeComputer(record, { ...holder, returnedOn: null, wipedOn: null })} onClose={onClose} />;

  return isReturn ? <FirstReturnForm known={known} onClose={onClose} /> : <FirstHolderForm known={known} state={state} onClose={onClose} />;
}

type DayFormProps = { readonly computer: Computer; readonly state: ComputerState; onClose(): void };

function DayForm({ computer, state, onClose }: DayFormProps) {
  const words = text.assets.computers;
  const today = toDay(Date.now());
  const field = state === 'toWipe' ? 'wipedOn' : 'returnedOn';
  const earliest = (field === 'wipedOn' ? computer.returnedOn : computer.issuedOn) ?? '';

  return (
    <InlineForm initial={today} action={words.steps[state]} check={(day) => checkDay(day, today, earliest)} onSave={(day) => changeComputer(computer, field === 'wipedOn' ? { wipedOn: day } : { holderId: null, issuedOn: null, returnedOn: day, wipedOn: null })} onClose={onClose}>
      {(day, set, problem) => <DayField label={words[field]} value={day} problem={problem} onChange={set} />}
    </InlineForm>
  );
}

function checkDay(day: string, today: string, earliest = ''): string | undefined {
  if (day === '' || day > today) return text.problem.datePast;

  return day < earliest ? text.problem.afterStart : undefined;
}

type Named = { readonly model: string; readonly serialNumber: string };
type FirstFormProps = { readonly known: Named; onClose(): void };

function FirstReturnForm({ known, onClose }: FirstFormProps) {
  const words = text.assets.computers;
  const today = toDay(Date.now());

  return (
    <InlineForm
      initial={{ ...known, day: today }}
      action={words.steps.holderLeft}
      check={(value) => checkNamed(value) ?? checkDay(value.day, today)}
      onSave={({ model, serialNumber, day }) => addComputer({ model, serialNumber, holderId: null, issuedOn: null, returnedOn: day, wipedOn: null })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <MissingNames known={known} value={value} problem={problem} onChange={(names) => set({ ...value, ...names })} />
          <DayField label={words.returnedOn} value={value.day} problem={checkNamed(value) ? undefined : problem} onChange={(day) => set({ ...value, day })} />
        </>
      )}
    </InlineForm>
  );
}

function FirstHolderForm({ known, state, onClose }: FirstFormProps & { readonly state: ComputerState }) {
  const words = text.assets.computers;
  const today = toDay(Date.now());

  return (
    <InlineForm
      initial={{ ...known, holder: { id: null as string | null, name: '', day: today } }}
      action={words.steps[state]}
      check={(value) => checkNamed(value) ?? checkHolder(value.holder, today)}
      onSave={({ model, serialNumber, holder }) => addComputer({ model, serialNumber, holderId: holder.id, issuedOn: holder.day, returnedOn: null, wipedOn: null })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <MissingNames known={known} value={value} problem={problem} onChange={(names) => set({ ...value, ...names })} />
          <HolderFields value={value.holder} problem={checkNamed(value) ? undefined : problem} onChange={(holder) => set({ ...value, holder })} />
        </>
      )}
    </InlineForm>
  );
}

function checkNamed({ model, serialNumber }: Named): string | undefined {
  return model.trim() && serialNumber.trim() ? undefined : text.problem.required;
}

/** Nobody types what the tool already said. */
function MissingNames({ known, value, problem, onChange }: { readonly known: Named; readonly value: Named; readonly problem: string | undefined; onChange(value: Named): void }) {
  const words = text.assets.computers;
  const { model, serialNumber } = value;

  return (
    <>
      {!known.model.trim() && <TextField label={words.model} value={model} problem={model.trim() ? undefined : problem} onChange={(next) => onChange({ model: next, serialNumber })} />}
      {!known.serialNumber.trim() && <TextField label={words.serial} value={serialNumber} problem={serialNumber.trim() ? undefined : problem} onChange={(next) => onChange({ model, serialNumber: next })} />}
    </>
  );
}

type Holder = { readonly id: string | null; readonly name: string; readonly day: string };

function checkHolder({ id, day }: Holder, today: string): string | undefined {
  return id === null ? text.assets.computers.fromList : checkDay(day, today);
}

type HandOutFormProps = { readonly action: ComputerState; onSave(holder: { readonly holderId: string | null; readonly issuedOn: string }): Promise<unknown>; onClose(): void };

function HandOutForm({ action, onSave, onClose }: HandOutFormProps) {
  const today = toDay(Date.now());

  return (
    <InlineForm<Holder> initial={{ id: null, name: '', day: today }} action={text.assets.computers.steps[action]} check={(value) => checkHolder(value, today)} onSave={({ id, day }) => onSave({ holderId: id, issuedOn: day })} onClose={onClose}>
      {(value, set, problem) => <HolderFields value={value} problem={problem} onChange={set} />}
    </InlineForm>
  );
}

export function HolderFields({ value, problem, onChange }: { readonly value: Holder; readonly problem?: string; onChange(value: Holder): void }) {
  const words = text.assets.computers;
  const people = (useResource(API.people, PEOPLE).data ?? []).filter(({ active }) => active);

  return (
    <>
      <PersonPicker label={words.holder} people={people} value={value.name} problem={value.id === null ? problem : undefined} onWrite={(name) => onChange({ ...value, id: null, name })} onChoose={({ id, name }) => onChange({ ...value, id, name })} />
      <DayField label={words.issuedOn} value={value.day} problem={value.id === null ? undefined : problem} onChange={(day) => onChange({ ...value, day })} />
    </>
  );
}

export function EditForm({ computer, onClose }: { readonly computer: Computer; onClose(): void }) {
  const words = text.assets.computers;
  const { model, serialNumber } = computer;

  return (
    <InlineForm initial={{ model, serialNumber }} check={checkNamed} onSave={(value) => changeComputer(computer, { model: value.model.trim(), serialNumber: value.serialNumber.trim() })} onClose={onClose}>
      {(value, set, problem) => (
        <>
          <TextField label={words.model} value={value.model} problem={value.model.trim() ? undefined : problem} onChange={(next) => set({ ...value, model: next })} />
          <TextField label={words.serial} value={value.serialNumber} problem={value.serialNumber.trim() ? undefined : problem} onChange={(next) => set({ ...value, serialNumber: next })} />
        </>
      )}
    </InlineForm>
  );
}
