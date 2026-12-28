import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { policyDetail, policySummary, type PolicyDetail, type PolicyDraft } from '../../model/api.gen.ts';
import { RequestFailure } from '../../model/failure.ts';
import { record, remove } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { approvePolicies, submitDraft } from '../../service/policies.ts';
import { say } from '../../service/toast.ts';
import { useHasRole, useLead, useRunsArea } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { waitsFor } from '../../util/confirmers.ts';
import { explainFailure } from '../../util/failure.ts';
import { itemPath } from '../../util/path.ts';
import { placesOf } from '../../util/policy-places.ts';
import { stateOf } from '../../util/policy.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from '../common/Link.tsx';
import { Box } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { PolicyChanges } from './PolicyChanges.tsx';

const POLICIES = array(policySummary);

type DraftBoxProps = {
  readonly policy: PolicyDetail;
  readonly draft: PolicyDraft;
  /** The page shows the new text now instead of the one in effect. */
  readonly shown: boolean;
  onShow(shown: boolean): void;
};

/** The next version on its way: what changes, and who has to say yes. */
export function DraftBox({ policy, draft, shown, onShow }: DraftBoxProps) {
  const words = text.policies;
  const waits = draft.state === 'WAITING_FOR_APPROVAL';
  const isApproved = draft.state === 'APPROVED';
  const [latest] = policy.versions;

  return (
    <Box tone="ask">
      <p>
        <b>{isApproved ? words.states.approved : waits ? words.states.waiting : words.draft}.</b> {words.draftBy(draft.authors.map(({ name }) => name).join(', '))}. {latest ? '' : words.firstText}
      </p>
      {draft.returnComment && !waits && (
        <p>
          <b>{words.returnedWith}</b> {draft.returnComment}
        </p>
      )}
      <Blanks names={placesOf(draft.text)} />
      {latest && (
        <>
          <PolicyChanges before={latest.text} after={draft.text} summary={draft.changeSummary} />
          <button type="button" class="link quiet" onClick={() => onShow(!shown)}>
            {shown ? words.showCurrent : words.showDraft}
          </button>
        </>
      )}
      {isApproved ? <Approved policy={policy} /> : waits ? <Approval key={draft.revision} policy={policy} draft={draft} /> : <Editing policy={policy} draft={draft} />}
    </Box>
  );
}

type StepProps = { readonly policy: PolicyDetail; readonly draft: PolicyDraft };

function Editing({ policy, draft }: StepProps) {
  const words = text.policies;
  const lead = useLead();
  const action = useAction();

  if (!lead) return null;

  const send = () =>
    action.run(async () => {
      await submitDraft(policy.id, draft.revision);
      say(words.sent);
    });

  return (
    <div>
      <div class="buttons">
        <button type="button" class="button button-main" disabled={action.busy || draft.emptyPlaces.length > 0} onClick={() => void send()}>
          {words.send}
        </button>
        <Discard policy={policy} />
      </div>
      <FormFailure failure={action.failure} />
    </div>
  );
}

function Discard({ policy: { id, versions } }: { readonly policy: PolicyDetail }) {
  const words = text.policies;
  const action = useAction();
  const discard = () =>
    action.run(async () => {
      await remove(itemPath(API.policies, id, 'draft'));

      // Without a version nothing is left of the policy.
      if (versions.length === 0) openPage('policies');
    });

  return (
    <button type="button" class="link quiet" disabled={action.busy} onClick={() => void discard()}>
      {words.discard}
    </button>
  );
}

/** A second person decides. An author can do it alone only with a reason that the auditor reads. */
function Approval({ policy: { id }, draft }: StepProps) {
  const words = text.policies;
  const action = useAction();
  const [open, setOpen] = useState<'reason' | 'return' | null>(null);
  const [mustRead, setMustRead] = useState(draft.suggestMustRead);
  const { revision, ownOnly, blockedBy, missingRole } = draft;

  if (!draft.mayApprove) return blockedBy.length > 0 || missingRole ? <p class="dim">{waitsFor(blockedBy, missingRole)}.</p> : null;

  const approve = async (selfApprovalReason: string | null) => {
    const {
      refused: [refusal]
    } = await approvePolicies([{ policyId: id, revision, selfApprovalReason, mustRead }]);

    if (refusal) throw new RequestFailure('rejected', text.policyApproval.codes[refusal.code] ?? explainFailure(refusal.code, refusal.details));
  };

  if (open === 'return') return <ReasonForm label={words.returnWhy} action={words.return} onReason={(comment) => record('POST', itemPath(API.policies, id, 'draft', 'return'), policyDetail, { revision, comment })} onClose={() => setOpen(null)} />;
  if (open === 'reason') return <ReasonForm label={words.ownText} placeholder={words.ownTextHint} action={words.approve} onReason={approve} onClose={() => setOpen(null)} />;

  return (
    <div>
      <label class="check">
        <input type="checkbox" checked={mustRead} onChange={() => setMustRead(!mustRead)} />
        <span>{words.mustRead}</span>
      </label>
      <div class="buttons">
        <button type="button" class={ownOnly ? 'button' : 'button button-main'} disabled={action.busy} onClick={() => (ownOnly ? setOpen('reason') : void action.run(() => approve(null)))}>
          {ownOnly ? words.approveOwn : words.approve}
        </button>
        <button type="button" class="button" onClick={() => setOpen('return')}>
          {words.return}
        </button>
      </div>
      <FormFailure failure={action.failure} />
    </div>
  );
}

/** For some seconds nothing has changed. The bar at the edge of the page counts them, and here is the way on. */
function Approved({ policy: { id } }: { readonly policy: PolicyDetail }) {
  const approver = useHasRole('APPROVER');
  const next = useResource(approver ? API.policies : null, POLICIES).data?.find((policy) => policy.id !== id && stateOf(policy) === 'waiting');

  if (!next) return null;

  return (
    <Link class="button" to={pathOf('policies', { id: next.id })}>
      {text.policies.nextPolicy}
    </Link>
  );
}

function Blanks({ names }: { readonly names: readonly string[] }) {
  const mayFill = useRunsArea('security');

  if (names.length === 0) return null;

  return (
    <>
      <p class="open-question">
        {text.policies.blanks(names.length)}: {names.join(', ')}
      </p>
      {mayFill && (
        <Link class="button button-main" to={pathOf('policies', { tab: 'blanks', rule: names[0] })}>
          {text.policies.fillIn}
        </Link>
      )}
    </>
  );
}
