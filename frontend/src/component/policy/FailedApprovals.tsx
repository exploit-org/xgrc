import type { PolicyApproval } from '../../model/api.gen.ts';
import { removeApproval } from '../../service/policies.ts';
import { text } from '../../text/text.ts';
import { explainFailure } from '../../util/failure.ts';
import { pathOf } from '../../util/route.ts';
import { useAction } from '../../util/useAction.ts';
import { usePolicyApprovals } from '../../util/usePolicyApprovals.ts';
import { Link } from '../common/Link.tsx';
import { Box } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';

/** What the person approved and what still did not take effect, with the reason. */
export function FailedApprovals() {
  return (
    <>
      {usePolicyApprovals().failed.map((approval) => (
        <Failed key={approval.id} approval={approval} />
      ))}
    </>
  );
}

function Failed({ approval: { id, policies } }: { readonly approval: PolicyApproval }) {
  const words = text.policyApproval;
  const action = useAction();

  return (
    <Box tone="ask">
      {policies
        .filter(({ state }) => state === 'FAILED')
        .map(({ policyId, title, code, details }) => (
          <p key={policyId}>
            <b>{words.failed(title)}.</b> {code === 'DRAFT_NOT_SUBMITTED' ? words.sentBack : (words.codes[code ?? ''] ?? explainFailure(code ?? '', details))}{' '}
            <Link to={pathOf('policies', { id: policyId })}>
              {text.common.open}
              <span class="visually-hidden">: {title}</span>
            </Link>
          </p>
        ))}
      <button type="button" class="button small" disabled={action.busy} onClick={() => void action.run(() => removeApproval(id))}>
        {words.remove}
      </button>
      <FormFailure failure={action.failure} />
    </Box>
  );
}
