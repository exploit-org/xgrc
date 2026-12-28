import type { NextStep, PolicySummary } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from '../common/Link.tsx';

/** The next step of exactly this policy: write it, finish it, approve it, answer its questions, or review it. */
export function PolicyStep({ step: { policy, policyTemplateId, policyTopic } }: { readonly step: NextStep }) {
  const words = text.control.policyStep;
  const lead = useLead();

  if (!policy)
    return (
      <>
        <p>
          <b>{words.missing}</b>
        </p>
        {lead && (
          <Link class="button button-main" to={pathOf('new', { id: 'policy', query: policyTemplateId ?? policyTopic ?? '' })}>
            {words.write}
          </Link>
        )}
      </>
    );

  const { state, action, path } = stepOf(policy);

  return (
    <>
      <p>
        <b>{state}</b>: {policy.title}
      </p>
      <Link class="button button-main" to={path}>
        {action}
      </Link>
    </>
  );
}

function stepOf({ id, draftState, state, openQuestions, blanks }: PolicySummary): { readonly state: string; readonly action: string; readonly path: string } {
  const words = text.control.policyStep;
  const page = pathOf('policies', { id });

  if (draftState === 'APPROVED') return { state: text.policies.states.approved, action: words.read, path: page };
  if (blanks > 0) return { state: text.policies.blanks(blanks), action: text.policies.fillIn, path: pathOf('policies', { tab: 'blanks' }) };
  if (draftState === 'WAITING_FOR_APPROVAL') return { state: text.policies.states.waiting, action: words.read, path: page };
  if (state === 'DRAFT') return { state: text.policies.states.draft, action: words.finish, path: pathOf('policies', { id, part: 'edit' }) };
  if (openQuestions > 0) return { state: text.policies.openQuestions(openQuestions), action: words.answer, path: pathOf('policies', { id, part: 'check' }) };

  return { state: text.policies.states.late, action: words.review, path: page };
}
