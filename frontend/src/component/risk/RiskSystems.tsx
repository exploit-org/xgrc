import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { systems as systemsSchema, type RiskDetail } from '../../model/api.gen.ts';
import { changeRisk } from '../../service/risks.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { COLOR_OF } from '../../util/square.ts';
import { useResource } from '../../util/useResource.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ManyOf } from '../form/ManyOf.tsx';

/** Where the risk is. Systems without a working key control stand first. */
export function RiskSystems({ risk, mayChange }: { readonly risk: RiskDetail; readonly mayChange: boolean }) {
  const words = text.risks;
  const office = useOffice();
  const [open, setOpen] = useState(false);
  const { systems, summary } = risk;
  const { shown, more } = useFold(systems);

  return (
    <Section
      title={words.where}
      count={summary.systemCount}
      action={
        mayChange && (
          <button type="button" class="button small" aria-expanded={open} onClick={() => setOpen(!open)}>
            {text.common.change}
            <span class="visually-hidden"> {words.where}</span>
          </button>
        )
      }
    >
      {open && (
        <Box>
          <SystemsForm risk={risk} onClose={() => setOpen(false)} />
        </Box>
      )}
      {summary.lacking > 0 && <p class="open-question">{words.lacking(summary.lacking, summary.systemCount)}</p>}
      {systems.length > 0 && (
        <Lines label={words.where}>
          {shown.map(({ id, name, owner, ownOwner, lacks }) => (
            <Line
              key={id}
              name={`system/${id}`}
              to={office ? pathOf('systems', { id }) : undefined}
              start={<Icon name="assets" />}
              title={name}
              detail={lacks.map(({ title }) => title).join(', ') || undefined}
              end={
                <>
                  <span class="squares">
                    {lacks.map(({ controlId, title, status }) => (
                      <Mark key={controlId} color={COLOR_OF[status]} title={`${title}: ${text.status[status]}`} />
                    ))}
                  </span>
                  <OwnerPicture owner={owner} asked={ownOwner !== null} />
                </>
              }
            />
          ))}
        </Lines>
      )}
      {more}
    </Section>
  );
}

function SystemsForm({ risk, onClose }: { readonly risk: RiskDetail; onClose(): void }) {
  const systems = useResource(API.systems, systemsSchema).data?.systems ?? [];

  return (
    <InlineForm initial={risk.state.systems} check={(chosen) => (chosen.length > 0 ? undefined : text.problem.choose)} onSave={(chosen) => changeRisk(risk, { systems: chosen })} onClose={onClose}>
      {(chosen, set, problem) => <ManyOf label={text.risks.where} items={systems.map(({ id, name }) => ({ id, name }))} value={chosen} problem={problem} onChange={set} />}
    </InlineForm>
  );
}
