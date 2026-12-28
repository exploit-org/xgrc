import type { IncidentDetail } from '../../model/api.gen.ts';
import { changeIncident, useEditing } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { Written } from '../common/Content.tsx';
import { Box } from '../common/PageTop.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { TaskLines } from '../task/TaskLines.tsx';
import { CorrectionForm } from './CorrectionForm.tsx';

/** What changes so that it does not happen again, as tasks of their owners. */
export function Corrections({ incident, mayChange }: { readonly incident: IncidentDetail; readonly mayChange: boolean }) {
  const words = text.incident;
  const { part, edit } = useEditing();
  const { corrections, noCorrections, revision, summary } = incident;
  const close = () => edit(null);

  return (
    <>
      {corrections.length > 0 && <TaskLines tasks={corrections} label={words.corrections} inside />}
      {noCorrections && corrections.length === 0 && (
        <p>
          {words.noCorrection}. <Written content={noCorrections} />
        </p>
      )}
      {part === 'correction' && (
        <Box>
          <CorrectionForm key={revision} incidentId={summary.id} revision={() => Promise.resolve(revision)} onClose={close} />
        </Box>
      )}
      {part === 'noCorrection' && (
        <Box>
          <ReasonForm label={words.noCorrectionWhy} onReason={(reason) => changeIncident(incident, { noCorrections: reason })} onClose={close} />
        </Box>
      )}
      {mayChange && part !== 'correction' && part !== 'noCorrection' && (
        <div class="buttons after-lines">
          <button type="button" class="button" onClick={() => edit('correction')}>
            {words.addCorrection}
          </button>
          {corrections.length === 0 && !noCorrections && (
            <button type="button" class="button" onClick={() => edit('noCorrection')}>
              {words.noCorrection}
            </button>
          )}
        </div>
      )}
    </>
  );
}
