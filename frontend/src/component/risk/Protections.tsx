import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { controlSummary, type RiskDetail } from '../../model/api.gen.ts';
import { changeRisk } from '../../service/risks.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { byUrgency, COLOR_OF } from '../../util/square.ts';
import { useResource } from '../../util/useResource.ts';
import { PickControls } from '../control/PickControls.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

const CONTROLS = array(controlSummary);

export function Protections({ risk, mayChange }: { readonly risk: RiskDetail; readonly mayChange: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <Section
      title={text.risks.protections}
      action={
        mayChange && (
          <button type="button" class="button small" aria-expanded={open} onClick={() => setOpen(!open)}>
            {text.common.change}
          </button>
        )
      }
    >
      {open && (
        <Box>
          <ProtectionsForm risk={risk} onClose={() => setOpen(false)} />
        </Box>
      )}
      <ProtectionLines risk={risk} />
    </Section>
  );
}

export function ProtectionLines({ risk: { summary } }: { readonly risk: RiskDetail }) {
  const words = text.risks;
  const office = useOffice();
  const { protections } = summary.position;

  if (protections.length === 0) return <p class="dim">{words.noProtections}</p>;

  return (
    <Lines label={words.protections}>
      {protections
        .toSorted((a, b) => Number(b.key) - Number(a.key) || byUrgency(a, b))
        .map(({ controlId, title, key, status, vouched }) => (
          <Line
            key={controlId}
            name={`control/${controlId}`}
            to={office ? pathOf('controls', { id: controlId }) : undefined}
            start={<Mark color={COLOR_OF[status]} />}
            title={title}
            detail={[key ? words.key : words.helps, vouched && words.vouched].filter(Boolean).join(', ')}
            end={text.status[status]}
          />
        ))}
    </Lines>
  );
}

function ProtectionsForm({ risk, onClose }: { readonly risk: RiskDetail; onClose(): void }) {
  const words = text.risks;
  const controls = useResource(API.controls, CONTROLS).data ?? [];

  return (
    <InlineForm initial={risk.state.protections} onSave={(protections) => changeRisk(risk, { protections })} onClose={onClose}>
      {(chosen, set) => (
        <PickControls controls={controls} chosen={chosen.map(({ controlId, key }) => ({ controlId, main: key }))} mainLabel={words.key} otherLabel={words.helps} onChange={(next) => set(next.map(({ controlId, main }) => ({ controlId, key: main })))} />
      )}
    </InlineForm>
  );
}
