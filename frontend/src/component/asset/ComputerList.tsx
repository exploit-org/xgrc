import { useState } from 'preact/hooks';
import { DEVICES } from '../../constant/collector.ts';
import type { Route } from '../../model/route.ts';
import { addComputer } from '../../service/computers.ts';
import { useHasRole, useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { COMPUTER_PROBLEMS, COMPUTER_STATES, holderOf, problemsOf, stateOfLaptop, type Laptop } from '../../util/computer.ts';
import { applyFilters, hasWords, type Filter } from '../../util/filters.ts';
import { pathOf } from '../../util/route.ts';
import { FilterBar } from '../common/FilterBar.tsx';
import { useFold } from '../common/Lines.tsx';
import { Link } from '../common/Link.tsx';
import { Box } from '../common/PageTop.tsx';
import { TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { HolderFields } from './ComputerForms.tsx';
import { ComputerLines } from './ComputerLines.tsx';

const FOLD = { most: 60, first: 50 };

/** Laptops and who has them. What has not come back or is not wiped stands first. */
export function ComputerList({ laptops, route }: { readonly laptops: readonly Laptop[]; readonly route: Route }) {
  const words = text.assets.computers;
  const lead = useLead();
  const administrator = useHasRole('ADMINISTRATOR');
  const [adding, setAdding] = useState(false);
  const isRead = laptops.some(({ read }) => read !== null);
  const filters: readonly Filter<Laptop>[] = [
    { id: 'state', name: text.control.state, choices: COMPUTER_STATES.map((id) => ({ id, name: words.states[id] })), matches: (item, choice) => stateOfLaptop(item) === choice },
    ...(isRead ? [{ id: 'check', name: words.check, choices: COMPUTER_PROBLEMS.map((id) => ({ id, name: words.problems[id] })), matches: (item: Laptop, choice: string) => problemsOf(item).some((problem) => problem === choice) }] : [])
  ];
  const found = applyFilters(laptops, filters, route.filters)
    .filter((item) => hasWords([item.record?.model, item.record?.serialNumber, item.read?.model, item.read?.serialNumber, item.read?.email, holderOf(item)?.name], route.query))
    .toSorted((a, b) => rankOf(a) - rankOf(b) || (holderOf(a)?.name ?? '').localeCompare(holderOf(b)?.name ?? ''));
  const { shown, more } = useFold(found, false, FOLD);

  return (
    <>
      <FilterBar route={route} filters={filters} total={laptops.length}>
        {lead && (
          <div class="buttons">
            {!isRead && administrator && (
              <Link class="button" to={pathOf('connect', { id: DEVICES })}>
                {words.connect}
              </Link>
            )}
            <button type="button" class="button" aria-expanded={adding} onClick={() => setAdding(!adding)}>
              {text.assets.newComputer}
            </button>
          </div>
        )}
      </FilterBar>
      {adding && (
        <Box>
          <NewComputerForm onClose={() => setAdding(false)} />
        </Box>
      )}
      {found.length === 0 ? <p class="empty">{laptops.length === 0 ? text.common.empty : text.common.noMatch}</p> : <ComputerLines laptops={shown} label={text.assets.tabs.computers} />}
      {more}
    </>
  );
}

/** A laptop with a wrong setting comes before those that are fine. */
function rankOf(laptop: Laptop): number {
  const isOnlyWrong = stateOfLaptop(laptop) === 'assigned' && problemsOf(laptop).length > 0;

  return isOnlyWrong ? COMPUTER_STATES.indexOf('nobody') + 0.5 : COMPUTER_STATES.indexOf(stateOfLaptop(laptop));
}

/** A new laptop can wait for somebody. A name that is not in the list of people is no holder. */
function NewComputerForm({ onClose }: { onClose(): void }) {
  const words = text.assets.computers;
  const initial = { model: '', serialNumber: '', holder: { id: null as string | null, name: '', day: toDay(Date.now()) } };

  return (
    <InlineForm
      initial={initial}
      check={({ model, serialNumber, holder }) => (model.trim() === '' || serialNumber.trim() === '' ? text.problem.required : holder.name.trim() !== '' && holder.id === null ? words.fromList : undefined)}
      onSave={({ model, serialNumber, holder }) => addComputer({ model: model.trim(), serialNumber: serialNumber.trim(), holderId: holder.id, issuedOn: holder.id ? holder.day : null, returnedOn: null, wipedOn: null })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <TextField label={words.model} value={value.model} problem={value.model.trim() ? undefined : problem} onChange={(model) => set({ ...value, model })} />
          <TextField label={words.serial} value={value.serialNumber} problem={value.serialNumber.trim() ? undefined : problem} onChange={(serialNumber) => set({ ...value, serialNumber })} />
          <HolderFields value={value.holder} problem={value.holder.name.trim() ? problem : undefined} onChange={(holder) => set({ ...value, holder })} />
        </>
      )}
    </InlineForm>
  );
}
