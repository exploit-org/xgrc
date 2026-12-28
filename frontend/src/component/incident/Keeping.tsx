import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { hold as holdSchema, type IncidentDetail } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { useLead, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { EraseContent, erasableFile, erasableText } from '../common/EraseContent.tsx';
import { Link } from '../common/Link.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { HoldForm } from './HoldForm.tsx';

/** How long the texts and files stay, and the two exceptions: longer, or gone now. */
export function Keeping({ incident }: { readonly incident: IncidentDetail }) {
  const words = text.incident;
  const lead = useLead();
  const office = useOffice();
  const [open, setOpen] = useState(false);
  const { summary, held, keptUntil } = incident;

  function describe() {
    if (held) return office ? <Link to={pathOf('incidents', { tab: 'rules' })}>{words.held}</Link> : words.held;
    if (keptUntil) return words.keptUntil(formatDay(keptUntil));

    return summary.closedAt === null ? words.keptOpen : words.keptForGood;
  }

  return (
    <Section title={words.keeping}>
      <p>
        {describe()}{' '}
        {lead && !held && (
          <button type="button" class="link quiet" aria-expanded={open} onClick={() => setOpen(!open)}>
            {text.rules.addHold}
          </button>
        )}
      </p>
      {open && (
        <Box>
          <HoldForm onSave={(name) => record('POST', API.holds, holdSchema, { name, incidentId: summary.id })} onClose={() => setOpen(false)} />
        </Box>
      )}
      {!held && <EraseContent contents={contentsOf(incident)} />}
    </Section>
  );
}

function contentsOf({ summary, description, assessment, cause, lessons, noCorrections, duties, timeline }: IncidentDetail) {
  const words = text.incident;
  const decisions = duties.flatMap(({ name, decision }) => (decision ? [{ name, ...decision }] : []));

  return [
    ...erasableText(words.contents.title, summary.title),
    ...erasableText(words.description, description),
    ...erasableText(words.contents.reason, assessment?.reason ?? null),
    ...erasableText(words.cause, cause),
    ...erasableText(words.lessons, lessons),
    ...erasableText(words.noCorrection, noCorrections),
    ...decisions.flatMap(({ name, reason, proofs }) => [...erasableText(name, reason), ...proofs.flatMap(({ file }) => erasableFile(file))]),
    ...timeline.flatMap(({ kind, number, text: written, proofs }) => [...erasableText(kind === 'REPORTED' ? words.reported : number === null ? words.contents.reason : words.contents.note(number), written), ...proofs.flatMap(({ file }) => erasableFile(file))])
  ];
}
