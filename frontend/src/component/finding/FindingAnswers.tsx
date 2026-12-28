import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { decision as decisionSchema, findingDetail, incidentReceipt, type Finding, type FindingDetail } from '../../model/api.gen.ts';
import { record, recordAtOnce } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { More } from '../common/Facts.tsx';
import { Box } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { MoreTimeForm } from './MoreTimeForm.tsx';

/** "Fixed" never makes it green. Only the next look of the source does. */
export function FindingAnswers({ detail: { finding, mayAct, moreTime } }: { readonly detail: FindingDetail }) {
  const words = text.finding;
  const action = useAction();
  const [open, setOpen] = useState(false);
  const done = () => action.run(async () => void (await record('POST', itemPath(API.findings, finding.id, 'done'), findingDetail, {})));

  if (finding.state !== 'OPEN' || (!mayAct && !moreTime)) return null;
  if (open && moreTime) return <MoreTimeForm findingId={finding.id} moreTime={moreTime} onClose={() => setOpen(false)} />;

  return (
    <>
      <div class="buttons finding-answers">
        {mayAct && (
          <button type="button" class="button button-main" disabled={action.busy} onClick={() => void done()}>
            {words.done}
          </button>
        )}
        {moreTime && (
          <button type="button" class="button" onClick={() => setOpen(true)}>
            {words.moreTime}
          </button>
        )}
      </div>
      <FormFailure failure={action.failure} />
      <Rare finding={finding} />
    </>
  );
}

/** Rare answers stay behind one quiet line. */
function Rare({ finding: { id, controlId, assetId } }: { readonly finding: Finding }) {
  const lead = useLead();
  const action = useAction();
  const [open, setOpen] = useState(false);
  const report = () =>
    action.run(async () => {
      const incident = await recordAtOnce('POST', itemPath(API.findings, id, 'incident'), incidentReceipt, {});

      openPage('incidents', { id: incident.id });
    });
  const exclude = (reason: string) => record('POST', API.controlDecisions, decisionSchema, { controlId, target: 'ASSET', targetId: assetId, kind: 'NOT_APPLICABLE', reason, until: null });

  return (
    <More title={text.control.otherOptions}>
      {open ? (
        <Box>
          <ReasonForm label={text.assets.asset.notApplyWhy} onReason={exclude} onClose={() => setOpen(false)} />
        </Box>
      ) : (
        <div class="buttons">
          {lead && (
            <button type="button" class="button" onClick={() => setOpen(true)}>
              {text.assets.asset.doesNotApply}
            </button>
          )}
          <button type="button" class="button" disabled={action.busy} onClick={() => void report()}>
            {text.incidentReport.fromFinding}
          </button>
        </div>
      )}
      <FormFailure failure={action.failure} />
    </More>
  );
}

export function Exception({ exception }: { readonly exception: NonNullable<FindingDetail['exception']> }) {
  const words = text.finding;
  const lead = useLead();
  const action = useAction();
  const { id, revision, reason, until, recordedBy, confirmedBy } = exception;
  const end = () => action.run(async () => void (await record('PUT', itemPath(API.controlDecisions, id), decisionSchema, { revision, reason, until, closed: true })));

  return (
    <Box>
      {until && (
        <p>
          <b>{words.exceptionUntil(formatDay(until))}</b>
        </p>
      )}
      <p>
        {reason}. <span class="dim">{words.exceptionBy(recordedBy.name, confirmedBy)}</span>
      </p>
      {lead && (
        <button type="button" class="button" disabled={action.busy} onClick={() => void end()}>
          {words.endException}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </Box>
  );
}
