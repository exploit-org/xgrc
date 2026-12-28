import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { policyDetail, policySummary, type PolicyDetail, type PolicyVersion } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { addYear, daysUntil, toDay } from '../../util/calendar.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { More } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { Box, PageTop } from '../common/PageTop.tsx';
import { ReferenceContext, RuleText } from '../common/RuleText.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { DraftBox } from '../policy/DraftBox.tsx';
import { PolicyBodyView } from '../policy/PolicyBodyView.tsx';
import { PolicyPaper } from '../policy/PolicyPaper.tsx';
import { RuleProof } from '../policy/RuleProof.tsx';
import { usePolicyLinks } from '../policy/usePolicyLinks.ts';

const POLICIES = array(policySummary);
/** A month before the day is a good time to read a policy again. */
const REVIEW_SOON_DAYS = 30;

export function PolicyPage({ id, rule }: { readonly id: string; readonly rule: string }) {
  return (
    <ReferenceContext.Provider value={usePolicyLinks()}>
      <Answer state={useResource(itemPath(API.policies, id), policyDetail)}>{(policy) => <Policy policy={policy} rule={rule} />}</Answer>
    </ReferenceContext.Provider>
  );
}

function Policy({ policy, rule }: { readonly policy: PolicyDetail; readonly rule: string }) {
  const words = text.policies;
  const lead = useLead();
  const { id, current, versions, draft, retirement, statements } = policy;
  const [showDraft, setShowDraft] = useState(false);
  // A draft can name nobody. Then the owner of the area gets it with the approval, and the list knows who that is.
  const summary = useResource(API.policies, POLICIES).data?.find((item) => item.id === id);
  const latest = current ?? versions[0] ?? null;
  const later = current ? versions.find(({ version }) => version > current.version) : undefined;
  const shown = draft && (showDraft || !latest) ? draft : latest;
  const isDraft = shown === draft;

  if (!shown) return null;

  const { purpose, scope } = shown.text;
  const mayEdit = lead && !retirement && draft?.state !== 'WAITING_FOR_APPROVAL' && draft?.state !== 'APPROVED';
  const changed = isDraft ? [] : statements.filter((statement) => statement.changed).map(({ statementId }) => statementId);
  const about = (
    <>
      {latest && !isDraft ? `${words.version(latest.version)}, ${words.owner}` : text.common.owner} <OwnerName owner={shown.owner ?? summary?.owner ?? null} asked={shown.owner !== null && summary?.ownOwner !== null} />. {changed.length > 0 && words.changed(changed)}
    </>
  );

  return (
    <>
      <PageTop title={shown.text.title} crumbs={[[words.title, pathOf('policies')]]} here={words.crumb} lead={about}>
        {current && (
          <Link class="button" to={pathOf('handbook', { id })}>
            {words.everybody}
          </Link>
        )}
        {latest && (
          <button type="button" class="button" onClick={() => window.print()}>
            {words.pdf}
          </button>
        )}
        {mayEdit && (
          <Link class="button button-main" to={pathOf('policies', { id, part: 'edit' })}>
            {text.common.change}
          </Link>
        )}
      </PageTop>
      {retirement && (
        <Box>
          <p>
            <b>{words.states.retired}.</b> {words.retiredBecause(retirement.retiredBy.name, retirement.reason)}
          </p>
        </Box>
      )}
      <WaitingBox waiting={policy.waiting} locked />
      {draft && <DraftBox policy={policy} draft={draft} shown={showDraft} onShow={setShowDraft} />}
      {later && !retirement && (
        <Box>
          <p>{words.startsLater(later.version, formatDay(later.effectiveFrom))}</p>
        </Box>
      )}
      {!retirement && <Questions id={id} />}
      {current && !draft && !retirement && !policy.waiting && <Review policy={policy} current={current} />}
      {purpose && (
        <p class="purpose">
          <RuleText source={purpose} />
        </p>
      )}
      {scope && (
        <p class="dim">
          {words.scope}: <RuleText source={scope} />
        </p>
      )}
      <PolicyBodyView text={shown.text} marked={rule} below={(statement) => <RuleProof policy={policy} statement={statement} status={isDraft ? null : statements.find(({ statementId }) => statementId === statement.id)} mayEdit={mayEdit} />} />
      <Versions policy={policy} />
      {lead && current && !retirement && !policy.waiting && <Retire policy={policy} current={current} />}
      {latest && <PolicyPaper version={latest} />}
    </>
  );
}

/** A document proves nothing until a person has shown where the answers are. */
function Questions({ id }: { readonly id: string }) {
  const words = text.policyQuestions;
  const lead = useLead();
  const open = useResource(API.policies, POLICIES).data?.find((policy) => policy.id === id)?.openQuestions ?? 0;

  if (open === 0) return null;

  return (
    <Box tone="ask">
      <p>
        <b>{words.title}</b>
      </p>
      {lead && (
        <Link class="button" to={pathOf('policies', { id, part: 'check' })}>
          {words.open}
        </Link>
      )}
    </Box>
  );
}

/** Reading it again without a change needs no new version. */
function Review({ policy: { id }, current }: { readonly policy: PolicyDetail; readonly current: PolicyVersion }) {
  const words = text.policies;
  const lead = useLead();
  const action = useAction();
  const now = Date.now();
  const left = daysUntil(current.reviewBy, now);
  const review = () =>
    action.run(async () => {
      await record('POST', itemPath(API.policies, id, 'review'), policyDetail, { version: current.version, reviewBy: addYear(toDay(now)) });
    });

  if (left > REVIEW_SOON_DAYS) return null;

  return (
    <Box tone="ask">
      <p>{left < 0 ? words.late : words.reviewBy(formatDay(current.reviewBy))}</p>
      {lead && (
        <button type="button" class="button button-main" disabled={action.busy} onClick={() => void review()}>
          {words.review}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </Box>
  );
}

function Versions({ policy: { versions } }: { readonly policy: PolicyDetail }) {
  const words = text.policies;

  if (versions.length === 0) return null;

  return (
    <More title={words.versions}>
      <ol class="history">
        {versions.map(({ version, effectiveFrom, approver, approvedAt, changeSummary, selfApprovalReason, reviewBy }) => (
          <li key={version}>
            <span class="dim">{words.versionOf(version, formatDay(effectiveFrom))}</span>
            <span>{changeSummary}</span>
            <span class="dim">
              {words.approvedBy(approver.name, formatDay(approvedAt))}
              {selfApprovalReason && `: ${selfApprovalReason}`}. {words.reviewBy(formatDay(reviewBy))}
            </span>
          </li>
        ))}
      </ol>
    </More>
  );
}

function Retire({ policy: { id }, current: { version } }: { readonly policy: PolicyDetail; readonly current: PolicyVersion }) {
  const words = text.policies;

  return (
    <More title={words.retire}>
      <ReasonForm label={words.retireWhy} action={words.retire} onReason={(reason) => record('POST', itemPath(API.policies, id, 'retirement'), policyDetail, { version, reason })} onClose={() => {}} />
    </More>
  );
}
