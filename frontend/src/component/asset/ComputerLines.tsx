import { useState } from 'preact/hooks';
import type { Computer } from '../../model/api.gen.ts';
import { useLead, useRunsArea } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { COMPUTER_COLORS, holderOf, problemsOf, stateOfLaptop, type ComputerState, type Laptop } from '../../util/computer.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Link } from '../common/Link.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Box } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { EditForm, StepForm } from './ComputerForms.tsx';
import { ComputerReadings } from './ComputerReadings.tsx';

type Open = { readonly id: string; readonly form: 'step' | 'wipe' | 'edit' };
type ComputerLinesProps = { readonly laptops: readonly Laptop[]; readonly label: string; /** The page of a person does not repeat their name. */ readonly own?: boolean };

/** Laptops, each with the one thing that comes next: it returns, it is wiped, or somebody gets it. */
export function ComputerLines({ laptops, label, own = false }: ComputerLinesProps) {
  const [open, setOpen] = useState<Open | null>(null);
  const toggle = (next: Open) => setOpen(open?.id === next.id && open.form === next.form ? null : next);
  const close = () => setOpen(null);

  return (
    <Lines label={label} class="lines computers">
      {laptops.map((laptop) => {
        const { id, record, read } = laptop;
        const state = stateOfLaptop(laptop);
        const holder = holderOf(laptop);
        const serial = record?.serialNumber ?? read?.serialNumber ?? '';
        const isFine = state === 'assigned' && problemsOf(laptop).length > 0;

        return (
          <li key={id}>
            <ul class="plain">
              <Line
                name={`computer/${id}`}
                start={<Mark color={isFine ? 'bad' : COMPUTER_COLORS[state]} />}
                title={
                  <>
                    {(record?.model ?? read?.model) || text.assets.computers.unnamed} <span class="dim number">{serial}</span>
                  </>
                }
                detail={
                  <>
                    <Situation laptop={laptop} state={state} own={own} />
                    {read && <ComputerReadings read={read} />}
                  </>
                }
                end={
                  <>
                    <Actions laptop={laptop} state={state} serial={serial} open={open?.id === id ? open.form : null} onToggle={(form) => toggle({ id, form })} />
                    {!own && holder && <OwnerPicture owner={holder} />}
                  </>
                }
              />
            </ul>
            {open?.id === id && <Box>{open.form === 'edit' && record ? <EditForm computer={record} onClose={close} /> : <StepForm laptop={laptop} state={open.form === 'wipe' ? 'toWipe' : state} onClose={close} />}</Box>}
          </li>
        );
      })}
    </Lines>
  );
}

type ActionsProps = { readonly laptop: Laptop; readonly state: ComputerState; readonly serial: string; readonly open: Open['form'] | null; onToggle(form: Open['form']): void };

/** Nobody has to record a laptop that a tool manages, so one that is fine has no button. */
function Actions({ laptop: { record, read }, state, serial, open, onToggle }: ActionsProps) {
  const lead = useLead();
  const runsPeople = useRunsArea('people');
  const isReturn = state === 'holderLeft' || state === 'assigned';
  // A record finds the laptop by its serial number. Without one, only the tool can say who has it.
  const canRecord = record !== null || read?.recordable === true;
  const hasStep = canRecord && (record ? runsPeople : isReturn ? runsPeople && state !== 'assigned' : lead);

  return (
    <>
      {record && runsPeople && (
        <button type="button" class="link quiet" aria-expanded={open === 'edit'} onClick={() => onToggle('edit')}>
          {text.common.change}
          <span class="visually-hidden"> {serial}</span>
        </button>
      )}
      {/* Somebody turned it on to wipe it, and the tool still has the old name. */}
      {state === 'holderLeft' && runsPeople && record?.returnedOn && !record.wipedOn && (
        <button type="button" class="button small" aria-expanded={open === 'wipe'} onClick={() => onToggle('wipe')}>
          {text.assets.computers.steps.toWipe}
          <span class="visually-hidden"> {serial}</span>
        </button>
      )}
      {hasStep && (
        <button type="button" class="button small" aria-expanded={open === 'step'} onClick={() => onToggle('step')}>
          {text.assets.computers.steps[state]}
          <span class="visually-hidden"> {serial}</span>
        </button>
      )}
    </>
  );
}

function Situation({ laptop, state, own }: { readonly laptop: Laptop; readonly state: ComputerState; readonly own: boolean }) {
  const words = text.assets.computers;
  const { record, read } = laptop;
  const tool = read?.readings[0]?.tool ?? '';
  const change = !record && read && !read.recordable && words.changeUser(tool);

  if (record && state === 'holderLeft' && record.holderWorksHere) return <span class="problem">{words.namesLeaver(tool, read?.person?.name ?? read?.email ?? '', record.holder?.name)}</span>;
  if (record && state !== 'nobody') return <Recorded computer={record} state={state} own={own} />;
  if (state === 'nobody') return <span class="problem">{[read?.email ? words.unknownAddress(read.email) : words.nobody, change].filter(Boolean).join('. ')}</span>;
  if (state === 'unclear') return <>{read?.named ? words.unclear : words.noNames(tool)}</>;

  return (
    <>
      {!own && read?.person?.personId && <Link to={pathOf('people', { id: read.person.personId })}>{read.person.name}</Link>} {state === 'holderLeft' && <span class="problem">{[words.notReturned, change].filter(Boolean).join('. ')}</span>}
    </>
  );
}

function Recorded({ computer: { holder, issuedOn, returnedOn, wipedOn }, state, own }: { readonly computer: Computer; readonly state: ComputerState; readonly own: boolean }) {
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
