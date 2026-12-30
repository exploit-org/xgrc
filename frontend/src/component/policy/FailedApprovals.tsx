import { removeApproval } from '../../service/policies.ts';
import { text } from '../../text/text.ts';
import { explainFailure } from '../../util/failure.ts';
import { pathOf } from '../../util/route.ts';
import { useAction } from '../../util/useAction.ts';
import { usePolicyApprovals } from '../../util/usePolicyApprovals.ts';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { FormFailure } from '../form/Form.tsx';

const FOLD = { most: 5, first: 4 };

/** What the person approved and what still did not take effect, one line for each with the reason. */
export function FailedApprovals() {
  const words = text.policyApproval;
  const approvals = usePolicyApprovals().failed;
  const policies = approvals.flatMap(({ id, policies }) => policies.filter(({ state }) => state === 'FAILED').map((policy) => ({ ...policy, approvalId: id })));
  const { shown, more } = useFold(policies, false, FOLD);

  if (policies.length === 0) return null;

  return (
    <Section title={words.failed} count={policies.length} action={more === null && <Dismiss ids={approvals.map(({ id }) => id)} />}>
      <Lines class="lines reason-lines" label={words.failed}>
        {shown.map(({ approvalId, policyId, title, code, details }) => (
          <Line
            key={`${approvalId}/${policyId}`}
            name={`failed/${policyId}`}
            to={pathOf('policies', { id: policyId })}
            start={<Mark color="wait" />}
            title={title}
            detail={code === 'DRAFT_NOT_SUBMITTED' ? words.sentBack : (words.codes[code ?? ''] ?? explainFailure(code ?? '', details))}
          />
        ))}
      </Lines>
      {more}
    </Section>
  );
}

function Dismiss({ ids }: { readonly ids: readonly string[] }) {
  const { busy, failure, run } = useAction();
  const dismiss = () =>
    run(async () => {
      for (const id of ids) await removeApproval(id);
    });

  return (
    <>
      <button type="button" class="button small" disabled={busy} onClick={() => void dismiss()}>
        {text.policyApproval.remove}
      </button>
      <FormFailure failure={failure} />
    </>
  );
}
