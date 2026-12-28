import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { VERIFY_COMMAND } from '../../constant/collector.ts';
import { home, source, type Framework, type Home } from '../../model/api.gen.ts';
import { api } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { addMonths, toDay } from '../../util/calendar.ts';
import { saveFile } from '../../util/download.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { BusyLabel } from '../common/BusyLabel.tsx';
import { CopyButton } from '../common/CopyButton.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { State } from '../common/Square.tsx';
import { DayField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';

const SOURCES = array(source);
const USUAL_MONTHS = 6;

/** Everything signed of the period in one file, and how somebody else checks it. */
export function AuditPackage({ framework: { periodFrom } }: { readonly framework: Framework }) {
  const start = useResource(API.home, home);

  return (
    <>
      <p class="lead">{text.package.contents}</p>
      <Download period={periodFrom} start={start.data} />
      {start.data && <Verification serverKeyId={start.data.serverKeyId} />}
    </>
  );
}

function Download({ period, start }: { readonly period: string | null; readonly start: Home | null }) {
  const words = text.package;
  const action = useAction();
  const today = toDay(Date.now());
  const [from, setFrom] = useState(period ?? addMonths(today, -USUAL_MONTHS));
  const problem = from === '' || from > today ? text.problem.datePast : undefined;
  const gaps = start ? start.controls.fails + start.controls.stale + start.controls.unknown : 0;
  const download = () => action.run(async () => saveFile(await api.download(`${API.auditPackage}?${new URLSearchParams({ from })}`), `xgrc-audit-${today}.zip`));

  return (
    <div class="fields">
      <DayField label={words.from} value={from} problem={problem} onChange={setFrom} />
      {start && (
        <Box tone={gaps > 0 ? 'ask' : 'soft'}>
          <State color={gaps > 0 ? 'wait' : 'ok'}>{gaps > 0 ? words.gaps(gaps) : words.noGaps}</State>
        </Box>
      )}
      <div class="foot">
        <button type="button" class="button button-main" disabled={action.busy || problem !== undefined} onClick={() => void download()}>
          <BusyLabel busy={action.busy} idle={words.download} active={words.preparing} />
        </button>
      </div>
      <FormFailure failure={action.failure} />
    </div>
  );
}

/** The keys must reach the auditor in another way, or a forged package could bring its own keys. */
function Verification({ serverKeyId }: { readonly serverKeyId: string }) {
  const words = text.package;
  const sources = useResource(API.sources, SOURCES).data ?? [];
  const command = [VERIFY_COMMAND.base, VERIFY_COMMAND.serverKey(serverKeyId), ...sources.map(({ id, keyId }) => VERIFY_COMMAND.sourceKey(id, keyId))].join(' \\\n  ');

  return (
    <Section title={words.verify}>
      <p class="lead">{words.verifyText}</p>
      <div class="command">
        <code>{command}</code>
        <CopyButton value={command} />
      </div>
    </Section>
  );
}
