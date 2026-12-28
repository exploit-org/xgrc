import { useRef, useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { policySummary, type PolicySummary, type RefusedPolicy } from '../../model/api.gen.ts';
import { approvePolicies } from '../../service/policies.ts';
import { useHasRole, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { explainFailure } from '../../util/failure.ts';
import { stateOf } from '../../util/policy.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer, NotForYou } from '../common/Answer.tsx';
import { More } from '../common/Facts.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { State } from '../common/Square.tsx';
import { AreaField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { FailedApprovals } from '../policy/FailedApprovals.tsx';
import { FillIn } from '../policy/WaitsFor.tsx';
import { NextItem } from '../work/NextItem.tsx';

const POLICIES = array(policySummary);
const NEEDS_REASON = 'SELF_APPROVAL_REASON_REQUIRED';

/** Several policies with one click. Each is one click away to be read before. */
export function ApprovePoliciesPage() {
  const state = useResource(API.policies, POLICIES);

  return useHasRole('APPROVER') ? <Answer state={state}>{(policies) => <Approval policies={policies} />}</Answer> : <NotForYou />;
}

function Approval({ policies }: { readonly policies: readonly PolicySummary[] }) {
  const words = text.policyApproval;
  const office = useOffice();
  const ready = policies.filter((policy) => stateOf(policy) === 'waiting');
  const approved = policies.filter((policy) => stateOf(policy) === 'approved');
  const blanks = policies.filter((policy) => stateOf(policy) === 'blanks');

  return (
    <>
      <PageTop title={words.title(ready.length)} crumbs={[office ? [text.policies.title, pathOf('policies')] : [text.nav.work, pathOf('home')]]} />
      <FailedApprovals />
      {approved.length > 0 && (
        <Box>
          <State color="wait">
            <b>{words.approved(approved.length)}</b>
          </State>
          <More title={text.common.details}>
            <ul class="bullets">
              {approved.map(({ id, title }) => (
                <li key={id}>{title}</li>
              ))}
            </ul>
          </More>
        </Box>
      )}
      {ready.length > 0 && <Choice policies={ready} />}
      {ready.length === 0 && approved.length === 0 && <p class="dim">{words.nothing}</p>}
      {ready.length === 0 && <NextItem />}
      {blanks.length > 0 && (
        <Section title={text.policies.groups.blanks} count={blanks.length} action={<FillIn />}>
          <Lines class="lines policy-lines" label={text.policies.groups.blanks}>
            {blanks.map((policy) => (
              <Line key={policy.id} name={`policy/${policy.id}`} to={pathOf('policies', { id: policy.id })} title={policy.title} detail={policy.summary ?? ''} end={text.policies.blanks(policy.blanks)} />
            ))}
          </Lines>
        </Section>
      )}
    </>
  );
}

function Choice({ policies }: { readonly policies: readonly PolicySummary[] }) {
  const words = text.policyApproval;
  const action = useAction();
  const revisions = useRevisions(policies);
  const [left, setLeft] = useState<readonly string[]>([]);
  const [refused, setRefused] = useState<readonly RefusedPolicy[]>([]);
  const [reason, setReason] = useState('');
  const isChanged = ({ id, draftRevision }: PolicySummary) => revisions.seen(id) !== draftRevision;
  const chosen = policies.filter((policy) => !left.includes(policy.id) && !isChanged(policy));
  const asksWhy = refused.some(({ code }) => code === NEEDS_REASON);

  function toggle(policy: PolicySummary) {
    const isChosen = chosen.includes(policy);

    // Whoever chooses a changed draft again has seen that it is a new one.
    if (!isChosen) revisions.accept(policy);

    setRefused(refused.filter(({ policyId }) => policyId !== policy.id));
    setLeft(isChosen ? [...left, policy.id] : left.filter((id) => id !== policy.id));
  }

  const approve = () =>
    action.run(async () => {
      const own = (id: string) => refused.some(({ policyId, code }) => policyId === id && code === NEEDS_REASON);
      const result = await approvePolicies(chosen.map(({ id, draftRevision }) => ({ policyId: id, revision: draftRevision ?? 0, selfApprovalReason: own(id) ? reason.trim() : null, mustRead: null })));

      setRefused(result.refused);
    });

  return (
    <>
      <Lines class="lines policy-lines" label={words.title(policies.length)}>
        {policies.map((policy) => {
          const { id, title, summary, rules } = policy;
          const refusal = refused.find(({ policyId }) => policyId === id);
          const problem = refusal ? (words.codes[refusal.code] ?? explainFailure(refusal.code, refusal.details)) : isChanged(policy) ? words.changed : null;

          return (
            <Line
              key={id}
              name={`policy/${id}`}
              to={pathOf('policies', { id })}
              start={<input class="above" type="checkbox" aria-label={words.pick(title)} checked={chosen.includes(policy)} onChange={() => toggle(policy)} />}
              title={title}
              detail={problem ? <span class="problem">{problem}</span> : (summary ?? '')}
              end={rules > 0 && text.policies.rules(rules)}
            />
          );
        })}
      </Lines>
      {asksWhy && (
        <div class="fields after-lines">
          <AreaField label={text.policies.ownText} placeholder={text.policies.ownTextHint} value={reason} onChange={setReason} />
        </div>
      )}
      <button type="button" class="button button-main after-lines" disabled={action.busy || chosen.length === 0 || (asksWhy && reason.trim() === '')} onClick={() => void approve()}>
        {words.approve(chosen.length)}
      </button>
      <FormFailure failure={action.failure} />
    </>
  );
}

/** The drafts as they were when the person saw them. The list refreshes by itself, and a newer draft is not chosen silently. */
function useRevisions(policies: readonly PolicySummary[]) {
  const known = useRef(new Map<string, number | null>());

  policies.filter(({ id }) => !known.current.has(id)).forEach(({ id, draftRevision }) => known.current.set(id, draftRevision));

  return {
    seen: (id: string) => known.current.get(id) ?? null,
    accept: ({ id, draftRevision }: PolicySummary) => void known.current.set(id, draftRevision)
  };
}
