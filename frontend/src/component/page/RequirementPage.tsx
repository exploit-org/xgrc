import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { requirementDetail, scope, type RequirementDetail } from '../../model/api.gen.ts';
import { changeScope } from '../../service/scopes.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { RequirementControls } from '../framework/RequirementControls.tsx';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { Link } from '../common/Link.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { RiskLines } from '../common/RiskLines.tsx';
import { AreaField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { useWhy } from '../form/useWhy.tsx';
import { FindingLines } from '../work/FindingLines.tsx';

export function RequirementPage({ frameworkId, id }: { readonly frameworkId: string; readonly id: string }) {
  return <Answer state={useResource(itemPath(API.requirements, frameworkId, encodeURIComponent(id)), requirementDetail)}>{(detail) => <Requirement detail={detail} />}</Answer>;
}

function Requirement({ detail }: { readonly detail: RequirementDetail }) {
  const words = text.requirement;
  const lead = useLead();
  const { frameworkId, frameworkName, requirement, excludable, findings, risks } = detail;
  const [excluding, setExcluding] = useState(false);
  // A second proposal about the same scope would replace the first one.
  const busy = useResource(excludable ? itemPath(API.scopes, frameworkId) : null, scope).data?.waiting ?? null;
  const excluded = requirement.exclusion !== null;
  // A sentence in the list, and a heading here.
  const heading = requirement.summary.replace(/\.$/, '');

  return (
    <>
      <PageTop title={`${requirement.id} ${heading}`} name={heading} crumbs={[[text.frameworks.title, pathOf('frameworks')], [frameworkName, pathOf('frameworks', { id: frameworkId })]]} here={requirement.id} />
      {detail.waiting.map((waiting) => (
        <WaitingBox key={waiting.id} waiting={waiting} named />
      ))}
      {excluded ? <Excluded detail={detail} busy={busy !== null} /> : <InTheWay findings={findings} status={requirement.status} />}
      <RequirementControls detail={detail} />
      {excluding && (
        <Box>
          <ExcludeForm detail={detail} onClose={() => setExcluding(false)} />
        </Box>
      )}
      {lead && !excluding && excludable && !excluded && !busy && (
        <div class="buttons after-lines">
          <button type="button" class="button" onClick={() => setExcluding(true)}>
            {words.exclude}
          </button>
        </div>
      )}
      {lead && busy && (
        <p class="hint">
          {text.approvals.busy} <Link to={pathOf('frameworks', { id: frameworkId, tab: 'scope' })}>{text.approvals.look}</Link>
        </p>
      )}
      {lead && !excludable && <p class="hint">{words.notAllowed}</p>}
      {risks.length > 0 && (
        <Section title={words.risks}>
          <RiskLines risks={risks} label={words.risks} />
        </Section>
      )}
    </>
  );
}

function InTheWay({ findings, status }: { readonly findings: RequirementDetail['findings']; readonly status: RequirementDetail['requirement']['status'] }) {
  const words = text.requirement;

  if (findings.length > 0)
    return (
      <Box tone="bad">
        <p>
          <b>{words.problem}</b>
        </p>
        <FindingLines findings={findings} label={words.problem} />
      </Box>
    );

  return <p class="dim">{status === 'PROVEN' ? words.calm : status === 'BROKEN' ? text.status.BROKEN : words.onlyWaiting}</p>;
}

function Excluded({ detail: { frameworkId, requirement }, busy }: { readonly detail: RequirementDetail; readonly busy: boolean }) {
  const words = text.requirement;
  const lead = useLead();
  const action = useAction();
  const why = useWhy();

  function include() {
    if (why.isMissing()) return;

    void action.run(async () => {
      await why.send((reason) => changeScope(frameworkId, ({ exclusions }) => ({ reason, exclusions: exclusions.filter(({ requirementId }) => requirementId !== requirement.id) })));
    });
  }

  return (
    <Box>
      <p>
        <b>{words.excluded}.</b> {requirement.exclusion}
      </p>
      {why.field}
      {lead && !busy && (
        <button type="button" class="button" disabled={action.busy} onClick={include}>
          {words.include}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </Box>
  );
}

/** One requirement and its own reason. Others that share a control are not touched. */
function ExcludeForm({ detail: { frameworkId, requirement }, onClose }: { readonly detail: RequirementDetail; onClose(): void }) {
  const words = text.requirement;
  const save = (reason: string, why: string | null) =>
    changeScope(frameworkId, ({ exclusions }) => ({ reason: why, exclusions: [...exclusions.filter(({ requirementId }) => requirementId !== requirement.id), { requirementId: requirement.id, reason: reason.trim() }] }));

  return (
    <InlineForm initial="" action={words.exclude} check={(reason) => (reason.trim() === '' ? text.problem.required : undefined)} onSave={save} onClose={onClose}>
      {(reason, set, problem) => <AreaField label={words.excludeWhy(requirement.id)} placeholder={words.excludeHint} value={reason} problem={problem} onChange={set} />}
    </InlineForm>
  );
}
