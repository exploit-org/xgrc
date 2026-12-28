import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { personSummary, type Computer } from '../../model/api.gen.ts';
import { changeComputer } from '../../service/computers.ts';
import { useRunsArea } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { COMPUTER_COLORS, stateOfComputer, type ComputerState } from '../../util/computer.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { formatDay } from '../../util/time.ts';
import { useResource } from '../../util/useResource.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Link } from '../common/Link.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Box } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { DayField, TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { PersonPicker } from '../form/PersonPicker.tsx';

const PEOPLE = array(personSummary);

type Open = { readonly id: string; readonly form: 'step' | 'edit' };
type ComputerLinesProps = { readonly computers: readonly Computer[]; readonly label: string; /** The page of a person does not repeat their name. */ readonly own?: boolean };

/** Laptops, each with the one thing that comes next: it returns, it is wiped, or somebody gets it. */
export function ComputerLines({ computers, label, own = false }: ComputerLinesProps) {
  const words = text.assets.computers;
  const mayChange = useRunsArea('people');
  const [open, setOpen] = useState<Open | null>(null);
  const toggle = (next: Open) => setOpen(open?.id === next.id && open.form === next.form ? null : next);
  const close = () => setOpen(null);

  return (
    <Lines label={label} class="lines computers">
      {computers.map((item) => {
        const state = stateOfComputer(item);
        const actions = (
          <>
            <button type="button" class="link quiet" aria-expanded={open?.id === item.id && open.form === 'edit'} onClick={() => toggle({ id: item.id, form: 'edit' })}>
              {text.common.change}
              <span class="visually-hidden"> {item.serialNumber}</span>
            </button>
            <button type="button" class="button small" aria-expanded={open?.id === item.id && open.form === 'step'} onClick={() => toggle({ id: item.id, form: 'step' })}>
              {words.steps[state]}
              <span class="visually-hidden"> {item.serialNumber}</span>
            </button>
          </>
        );

        return (
          <li key={item.id}>
            <ul class="plain">
              <Line
                name={`computer/${item.id}`}
                start={<Mark color={COMPUTER_COLORS[state]} />}
                title={
                  <>
                    {item.model} <span class="dim number">{item.serialNumber}</span>
                  </>
                }
                detail={<Situation computer={item} state={state} own={own} />}
                end={
                  <>
                    {mayChange && actions}
                    {!own && item.holder && <OwnerPicture owner={item.holder} />}
                  </>
                }
              />
            </ul>
            {open?.id === item.id && <Box>{open.form === 'edit' ? <EditForm computer={item} onClose={close} /> : <StepForm computer={item} state={state} onClose={close} />}</Box>}
          </li>
        );
      })}
    </Lines>
  );
}

function Situation({ computer: { holder, issuedOn, returnedOn, wipedOn }, state, own }: { readonly computer: Computer; readonly state: ComputerState; readonly own: boolean }) {
  const words = text.assets.computers;

  if (state === 'available') return <>{wipedOn ? words.wiped(formatDay(wipedOn)) : words.unused}</>;
  if (state === 'toWipe') return <span class="problem">{words.toWipe(formatDay(returnedOn!))}</span>;

  const since = issuedOn && words.since(formatDay(issuedOn));

  return (
    <>
      {!own && holder?.personId && <Link to={pathOf('people', { id: holder.personId })}>{holder.name}</Link>} {state === 'holderLeft' ? <span class="problem">{words.notReturned}</span> : since}
    </>
  );
}

type FormProps = { readonly computer: Computer; onClose(): void };

function StepForm({ computer, state, onClose }: FormProps & { readonly state: ComputerState }) {
  const words = text.assets.computers;
  const today = toDay(Date.now());

  if (state === 'available') return <HandOutForm computer={computer} onClose={onClose} />;

  const field = state === 'toWipe' ? 'wipedOn' : 'returnedOn';
  const earliest = (field === 'wipedOn' ? computer.returnedOn : computer.issuedOn) ?? '';

  return (
    <InlineForm initial={today} action={words.steps[state]} check={(day) => (day === '' || day > today ? text.problem.datePast : day < earliest ? text.problem.afterStart : undefined)} onSave={(day) => changeComputer(computer, field === 'wipedOn' ? { wipedOn: day } : { holderId: null, issuedOn: null, returnedOn: day })} onClose={onClose}>
      {(day, set, problem) => <DayField label={words[field]} value={day} problem={problem} onChange={set} />}
    </InlineForm>
  );
}

type Holder = { readonly id: string | null; readonly name: string; readonly day: string };

function HandOutForm({ computer, onClose }: FormProps) {
  const words = text.assets.computers;
  const today = toDay(Date.now());

  return (
    <InlineForm<Holder>
      initial={{ id: null, name: '', day: today }}
      action={words.steps.available}
      check={({ id, day }) => (id === null ? words.fromList : day === '' || day > today ? text.problem.datePast : undefined)}
      onSave={({ id, day }) => changeComputer(computer, { holderId: id, issuedOn: day, returnedOn: null, wipedOn: null })}
      onClose={onClose}
    >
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

function EditForm({ computer, onClose }: FormProps) {
  const words = text.assets.computers;
  const { model, serialNumber } = computer;

  return (
    <InlineForm initial={{ model, serialNumber }} check={(value) => (value.model.trim() && value.serialNumber.trim() ? undefined : text.problem.required)} onSave={(value) => changeComputer(computer, { model: value.model.trim(), serialNumber: value.serialNumber.trim() })} onClose={onClose}>
      {(value, set, problem) => (
        <>
          <TextField label={words.model} value={value.model} problem={value.model.trim() ? undefined : problem} onChange={(next) => set({ ...value, model: next })} />
          <TextField label={words.serial} value={value.serialNumber} problem={value.serialNumber.trim() ? undefined : problem} onChange={(next) => set({ ...value, serialNumber: next })} />
        </>
      )}
    </InlineForm>
  );
}
