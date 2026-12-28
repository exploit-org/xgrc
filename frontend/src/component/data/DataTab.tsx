import { useState } from 'preact/hooks';
import type { DataSummary } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { useLead, useMethod } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { applyFilters, choicesOf, hasWords, type Filter } from '../../util/filters.ts';
import { FilterBar } from '../common/FilterBar.tsx';
import { useLevelName } from '../common/Names.tsx';
import { Box } from '../common/PageTop.tsx';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { ClassesForm } from './ClassesForm.tsx';
import { DataForm } from './DataForm.tsx';
import { DataLines } from './DataLines.tsx';

const NO_OWNER = 'none';

/** The classes of the company with the kinds of data in each of them, the most sensitive one first. */
export function DataTab({ kinds, route }: { readonly kinds: readonly DataSummary[]; readonly route: Route }) {
  const words = text.assets.data;
  const lead = useLead();
  const method = useMethod();
  const levelName = useLevelName();
  const [open, setOpen] = useState<'add' | 'classes' | null>(null);
  const close = () => setOpen(null);
  const filters: readonly Filter<DataSummary>[] = [
    {
      id: 'owner',
      name: text.common.owner,
      choices: [{ id: NO_OWNER, name: text.common.nobody }, ...choicesOf(kinds, ({ owner }) => owner && { id: owner.personId ?? owner.name, name: owner.name })],
      matches: ({ owner }, choice) => (choice === NO_OWNER ? owner === null : (owner?.personId ?? owner?.name) === choice)
    }
  ];
  const found = applyFilters(kinds, filters, route.filters).filter(({ name, description }) => hasWords([name, description], route.query));
  const isFiltered = found.length < kinds.length;

  if (!method) return null;

  const classes = method.classes.toReversed().filter(({ id }) => !isFiltered || found.some(({ dataClass }) => dataClass === id));

  return (
    <>
      <WaitingBox waiting={method.waiting} />
      <FilterBar route={route} filters={filters} total={kinds.length}>
        {lead && (
          <div class="buttons">
            <button type="button" class="button" aria-expanded={open === 'add'} onClick={() => setOpen(open === 'add' ? null : 'add')}>
              {words.add}
            </button>
            {!method.waiting && (
              <button type="button" class="button" aria-expanded={open === 'classes'} onClick={() => setOpen(open === 'classes' ? null : 'classes')}>
                {words.editClasses}
              </button>
            )}
          </div>
        )}
      </FilterBar>
      {open === 'add' && (
        <Box>
          <DataForm classes={method.classes} onClose={close} />
        </Box>
      )}
      {open === 'classes' && (
        <Box>
          <ClassesForm method={method} onClose={close} />
        </Box>
      )}
      {found.length === 0 && isFiltered && <p class="empty">{text.common.noMatch}</p>}
      {classes.map(({ id, name, importance }) => (
        <section key={id} class="group">
          <div class="group-top">
            <h2>
              {name} <span>{levelName(importance)}</span>
            </h2>
          </div>
          <DataLines kinds={found.filter(({ dataClass }) => dataClass === id)} classes={method.classes} label={name} />
        </section>
      ))}
    </>
  );
}
