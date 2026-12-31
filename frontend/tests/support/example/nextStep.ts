import { productOf } from './products.ts';
import type { ControlDetail, NextStep, PolicySummary, Source, StepItem, Task } from '../../../src/model/api.gen.ts';
import { CHECKS, controlOf, fixesFor, POLICY_TEMPLATES, TASK_TEMPLATES } from './catalog.ts';
import type { States } from './states.ts';

type Records = readonly StepItem[];
type Behind = { readonly states: States; readonly sources: readonly Source[]; readonly policies: readonly PolicySummary[]; readonly records: Records; readonly task: Task | null; readonly restoreTask: Task | null };

const MOST_ITEMS = 100;
const RESTORE = 'continuity.restore';
const RESTORE_TEST = 'restore-test';
const KINDS = ['aws', 'azure', 'devices', 'directory', 'gcp', 'github', 'gitlab', 'linux', 'oci'] as const;
/** Who has one of these does not have to hear about the others. */
const ALTERNATIVES: readonly (readonly string[])[] = [['aws', 'azure', 'gcp', 'oci'], ['github', 'gitlab']];
const EMPTY: NextStep = { kind: 'WORKS', fixes: [], care: null, items: [], itemCount: 0, task: null, taskTemplate: null, policy: null, policyTemplateId: null, policyTopic: null, sources: [] };

/** The one thing that closes a control. The server decides it with the same cases. */
export function nextStepOf(id: string, behind: Behind): NextStep {
  const { states, task, restoreTask, policies, records } = behind;
  const summary = states.summary(id);
  const decided = states.decisions().some((decision) => decision.controlId === id && decision.target === 'COMPANY' && !decision.closed);

  if (decided) return { ...EMPTY, kind: 'DECIDED' };

  switch (summary.behind) {
    case 'TASK':
      return { ...EMPTY, kind: task ? 'DO_TASK' : 'SCHEDULE_TASK', task, taskTemplate: TASK_TEMPLATES.find(({ topic }) => topic === id.slice('task.'.length)) ?? null };
    case 'DOCUMENT':
      return policyStep(id.slice('policy.'.length), summary.status, policies);
    case 'RECORDS':
      if (records.length > 0 && ['BROKEN', 'UNKNOWN'].includes(summary.status)) return { ...EMPTY, ...repair(id, records), ...(id === RESTORE ? { task: restoreTask, taskTemplate: TASK_TEMPLATES.find(({ topic }) => topic === RESTORE_TEST) ?? null } : {}) };

      return { ...EMPTY, kind: summary.status === 'PROVEN' ? 'WORKS' : 'NOTHING_TO_CHECK' };
    default:
      return machineStep(id, behind);
  }
}

/** Steps that are the same for everything stand once above the list. */
function repair(id: string, records: Records): Pick<NextStep, 'kind' | 'fixes' | 'care' | 'items' | 'itemCount'> {
  const own = new Set(records.map(({ fixes }) => JSON.stringify(fixes)));
  const isShared = own.size === 1;
  const check = CHECKS.find(({ controlId }) => controlId === id);
  const shared = records[0]!.fixes.length > 0 ? records[0]!.fixes : check ? fixesFor(check.id, null) : [];

  return { kind: 'FIX_RECORDS', fixes: isShared ? shared : [], care: isShared ? (records[0]!.care ?? check?.care ?? null) : null, items: records.slice(0, MOST_ITEMS).map((item) => (isShared ? { ...item, fixes: [], care: null } : item)), itemCount: records.length };
}

function policyStep(topic: string, status: ControlDetail['summary']['status'], policies: readonly PolicySummary[]): NextStep {
  const policy = policies.find(({ topics, state }) => state !== 'RETIRED' && topics.includes(topic)) ?? null;

  if (policy && status === 'PROVEN') return { ...EMPTY, policy };

  return { ...EMPTY, kind: 'POLICY', policy, policyTopic: topic, policyTemplateId: policy ? null : (POLICY_TEMPLATES.find(({ text }) => text.topics.includes(topic))?.id ?? null) };
}

function machineStep(id: string, { states, sources }: Behind): NextStep {
  const findings = states.findings().filter(({ controlId }) => controlId === id);
  const { status } = states.summary(id);

  if (findings.length > 0)
    return {
      ...EMPTY,
      kind: 'FIX_PLACES',
      sources: silent(id, sources).filter(({ problem }) => problem === 'INCOMPLETE' || problem === 'SILENT'),
      itemCount: findings.length,
      items: findings.slice(0, MOST_ITEMS).map((finding) => ({
        target: { kind: 'FINDING', id: finding.id },
        name: finding.assetName,
        action: finding.action,
        detail: finding.systemName,
        fixes: fixesFor(finding.checkId, finding.assetName),
        care: CHECKS.find((check) => check.id === finding.checkId)?.care ?? null,
        owner: finding.owner,
        ownOwner: states.ownOwnerOf(finding),
        since: finding.since,
        waiting: finding.state === 'CHECKING' || finding.state === 'PROPOSED'
      }))
    };

  if (status === 'PROVEN') return EMPTY;

  const missing = silent(id, sources);

  return missing.length > 0 && status !== 'NOTHING_TO_CHECK' ? { ...EMPTY, kind: 'CONNECT_SOURCE', sources: missing } : { ...EMPTY, kind: 'NOTHING_TO_CHECK' };
}

/** Sources that are not there or do not answer in full. */
function silent(id: string, sources: Behind['sources']): NextStep['sources'] {
  const kinds = [...new Set(controlOf(id).checks.map(({ fact }) => fact.split('.')[0]))].flatMap((name) => KINDS.filter((kind) => kind === name));

  return kinds.flatMap((kind): NextStep['sources'] => {
    const known = sources.filter((source) => source.kind === kind);

    if (known.length === 0 && ALTERNATIVES.some((kinds) => kinds.includes(kind) && sources.some((source) => kinds.includes(source.kind)))) return [];
    if (known.length === 0) return [{ kind, kindName: productOf(kind), sourceId: null, problem: 'NOT_CONNECTED' as const }];

    return known.flatMap((source): NextStep['sources'] => {
      if (source.state === 'WAITING') return [{ kind, kindName: productOf(kind), sourceId: source.id, problem: 'NOT_ADMITTED' as const }];
      if (source.silent) return [{ kind, kindName: productOf(kind), sourceId: source.id, problem: 'SILENT' as const }];

      return source.gaps.length > 0 ? [{ kind, kindName: productOf(kind), sourceId: source.id, problem: 'INCOMPLETE' as const }] : [];
    });
  });
}
