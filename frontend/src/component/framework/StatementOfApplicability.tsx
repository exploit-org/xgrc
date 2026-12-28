import { API } from '../../constant/api.ts';
import { applicability, type Applicability } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { useHasRole, useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Box } from '../common/PageTop.tsx';
import { Squares } from '../common/Square.tsx';
import { FormFailure } from '../form/Form.tsx';

/** What applies and what does not, each with a reason. It is made from what the company has already said. */
export function StatementOfApplicability({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.applicability, id), applicability)}>{(statement) => <Statement statement={statement} />}</Answer>;
}

function Statement({ statement }: { readonly statement: Applicability }) {
  const words = text.applicability;
  const { frameworkId, lines } = statement;
  const applying = lines.filter(({ applies }) => applies).length;

  return (
    <>
      <Approval statement={statement} />
      <p class="hint">{words.counts(applying, lines.length - applying)}</p>
      <Lines label={words.title} class="lines requirements">
        {lines.map(({ requirementId, summary, applies, reason, controls }) => (
          <Line
            key={requirementId}
            name={`requirement/${requirementId}`}
            to={pathOf('requirements', { id: frameworkId, part: requirementId })}
            faded={!applies}
            title={
              <>
                <span class="number dim">{requirementId}</span> {summary}
              </>
            }
            detail={reason}
            end={applies ? <Squares controls={controls} /> : words.out}
          />
        ))}
      </Lines>
    </>
  );
}

function Approval({ statement: { frameworkId, revision, digest, approved, changedSinceApproval, approvedBy, approvedAt } }: { readonly statement: Applicability }) {
  const words = text.applicability;
  const approver = useHasRole('APPROVER');
  const lead = useLead();
  const action = useAction();
  const approve = () => action.run(async () => void (await record('POST', itemPath(API.applicability, frameworkId), applicability, { revision, digest })));
  const last = approvedBy && approvedAt ? words.approved(approvedBy.name, formatDay(approvedAt)) : '';

  if (approved)
    return (
      <Box>
        <p>{last}</p>
      </Box>
    );

  return (
    <Box tone="ask">
      <p>{changedSinceApproval ? `${last} ${words.changed}` : words.notYet}</p>
      {lead && !approver && <p class="dim">{words.whoApproves}</p>}
      {approver && (
        <button type="button" class="button button-main" disabled={action.busy} onClick={() => void approve()}>
          {words.approve}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </Box>
  );
}
