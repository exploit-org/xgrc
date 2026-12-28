import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { systemDetail, systems as systemsSchema, type SystemSummary } from '../../model/api.gen.ts';
import { api } from '../../service/application.ts';
import { changeSystem } from '../../service/systems.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { AreaField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { Picker } from '../form/Picker.tsx';

const change = async (id: string, audited: boolean, notAuditedReason: string | null) => changeSystem(await api.read(itemPath(API.systems, id), systemDetail), { audited, notAuditedReason });

/** Every system is in scope unless somebody has left it out. So a list of a hundred shows only the exceptions. */
export function SystemsInScope() {
  const words = text.scope;
  const lead = useLead();
  const [open, setOpen] = useState(false);

  return (
    <Answer state={useResource(API.systems, systemsSchema)}>
      {({ systems }) => {
        const out = systems.filter(({ audited }) => !audited);

        return (
          <Section
            title={words.systems}
            action={
              lead && (
                <button type="button" class="button small" aria-expanded={open} onClick={() => setOpen(!open)}>
                  {words.leaveOutSystem}
                </button>
              )
            }
          >
            <p class="dim">
              {words.inScope(systems.length - out.length, systems.length)}, {words.shared}
            </p>
            {open && (
              <Box>
                <LeaveOutForm systems={systems.filter(({ audited }) => audited)} onClose={() => setOpen(false)} />
              </Box>
            )}
            <LeftOut systems={out} />
          </Section>
        );
      }}
    </Answer>
  );
}

function LeftOut({ systems }: { readonly systems: readonly SystemSummary[] }) {
  const words = text.scope;
  const lead = useLead();
  const action = useAction();
  const { shown, more } = useFold(systems);

  if (systems.length === 0) return null;

  return (
    <>
      <Lines label={text.requirement.excluded}>
        {shown.map(({ id, name, purpose, waiting }) => (
          <Line
            key={id}
            name={`system/${id}`}
            to={pathOf('systems', { id })}
            start={<Icon name="assets" />}
            title={name}
            detail={purpose}
            end={
              <>
                {text.requirement.excludedCount}
                {lead && !waiting && (
                  <button type="button" class="link quiet above" disabled={action.busy} onClick={() => void action.run(async () => void (await change(id, true, null)))}>
                    {words.include}
                    <span class="visually-hidden"> {name}</span>
                  </button>
                )}
              </>
            }
          />
        ))}
      </Lines>
      {more}
      <FormFailure failure={action.failure} />
    </>
  );
}

function LeaveOutForm({ systems, onClose }: { readonly systems: readonly SystemSummary[]; onClose(): void }) {
  const words = text.scope;

  return (
    <InlineForm
      initial={{ id: '', name: '', reason: '' }}
      action={words.leaveOut}
      check={({ id, reason }) => (id === '' ? text.problem.choose : reason.trim() === '' ? text.problem.required : undefined)}
      onSave={({ id, reason }) => change(id, false, reason.trim())}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <Picker label={text.assets.asset.system} items={systems} value={value.name} problem={value.id === '' ? problem : undefined} onWrite={(name) => set({ ...value, id: '', name })} onChoose={({ id, name }) => set({ ...value, id, name })} />
          <AreaField label={text.common.why} value={value.reason} problem={value.id === '' ? undefined : problem} onChange={(reason) => set({ ...value, reason })} />
        </>
      )}
    </InlineForm>
  );
}
