import { useState } from 'preact/hooks';
import type { Computer } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { addComputer } from '../../service/computers.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { COMPUTER_STATES, stateOfComputer } from '../../util/computer.ts';
import { applyFilters, hasWords, type Filter } from '../../util/filters.ts';
import { FilterBar } from '../common/FilterBar.tsx';
import { useFold } from '../common/Lines.tsx';
import { Box } from '../common/PageTop.tsx';
import { TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ComputerLines, HolderFields } from './ComputerLines.tsx';

const FOLD = { most: 60, first: 50 };

/** Laptops and who has them. What has not come back or is not wiped stands first. */
export function ComputerList({ computers, route }: { readonly computers: readonly Computer[]; readonly route: Route }) {
  const words = text.assets.computers;
  const lead = useLead();
  const [adding, setAdding] = useState(false);
  const filters: readonly Filter<Computer>[] = [{ id: 'state', name: text.control.state, choices: COMPUTER_STATES.map((id) => ({ id, name: words.states[id] })), matches: (item, choice) => stateOfComputer(item) === choice }];
  const found = applyFilters(computers, filters, route.filters)
    .filter(({ model, serialNumber, holder }) => hasWords([model, serialNumber, holder?.name], route.query))
    .toSorted((a, b) => COMPUTER_STATES.indexOf(stateOfComputer(a)) - COMPUTER_STATES.indexOf(stateOfComputer(b)) || (a.holder?.name ?? '').localeCompare(b.holder?.name ?? ''));
  const { shown, more } = useFold(found, false, FOLD);

  return (
    <>
      <FilterBar route={route} filters={filters} total={computers.length}>
        {lead && (
          <div class="buttons">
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
      {found.length === 0 ? <p class="empty">{computers.length === 0 ? text.common.empty : text.common.noMatch}</p> : <ComputerLines computers={shown} label={text.assets.tabs.computers} />}
      {more}
    </>
  );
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
