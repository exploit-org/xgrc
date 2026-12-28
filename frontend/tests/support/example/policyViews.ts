import type { HandbookEntry, HandbookPolicy, PolicyBody, PolicyDetail, PolicyDraft, PolicyText, PolicyVersion, PolicySummary, StatementStatus } from '../../../src/model/api.gen.ts';
import { isOver, toDay } from '../../../src/util/calendar.ts';
import { changesBetween } from '../../../src/util/policy-changes.ts';
import { statementsOf } from '../../../src/util/policy-text.ts';
import { CONTROLS, POLICY_TEMPLATES, POLICY_TOPICS } from './catalog.ts';
import { missingApprover } from './Confirmations.ts';
import type { ExamplePerson } from './people.ts';
import { emptyPlaces, type StoredDraft, type StoredPolicy } from './PolicyBook.ts';
import { Rejection } from './rejection.ts';
import type { States } from './states.ts';

const RULE = /^[A-Z]{2,4}-\d+$/;

/** The answers about policies and the handbook. */
export class PolicyViews {
  private readonly states: States;

  constructor(states: States) {
    this.states = states;
  }

  /** An auditor sees no draft, because nothing in it has been decided. */
  list(withDrafts = true): readonly PolicySummary[] {
    return this.states.company.policies.all().filter(({ versions }) => withDrafts || versions.length > 0).map((policy) => {
      const [version] = policy.versions;
      const { text, owner } = version ?? policy.draft!;
      const facts = draftFacts(policy.id, policy.draft && withDrafts ? policy.draft : null, text);

      return {
        id: policy.id,
        topics: text.topics,
        audience: text.audience,
        title: text.title,
        format: text.body.format,
        owner: this.states.ownerIn(facts.areaId, owner),
        ownOwner: owner,
        state: this.stateOf(policy),
        openQuestions: openQuestions(text).length,
        ...facts,
        version: version?.version ?? null,
        reviewBy: version?.reviewBy ?? null,
        draftState: withDrafts && policy.draft ? this.draftState(policy.id, policy.draft) : null,
        contradictions: version ? this.statuses(version, policy.versions[1]).filter(({ status }) => status === 'BROKEN').length : 0,
        confirmations: policy.readers.size,
        waiting: this.states.waitingFor('POLICY', policy.id)
      };
    });
  }

  detail(id: string, person: ExamplePerson): PolicyDetail {
    const policy = this.states.company.policies.find(id);
    const { versions, draft, retirement } = policy;
    const sees = person.roles.includes('LEAD') || person.roles.includes('APPROVER');
    const texts = [...versions.map(({ text }) => text), ...(draft ? [draft.text] : [])];
    const numbers = texts.flatMap(({ body }) => statementsOf(body).map((statement) => Number(statement.id.split('-')[1])));
    const current = versions.find(({ effectiveFrom }) => effectiveFrom <= toDay(this.states.now)) ?? versions[0] ?? null;

    return {
      id,
      state: this.stateOf(policy),
      current,
      statements: current ? this.statuses(current, versions[versions.indexOf(current) + 1]) : [],
      versions,
      draft: draft && sees ? { ...this.draft(draft, versions[0], person), state: this.draftState(id, draft) } : null,
      retirement,
      nextStatementNumber: Math.max(0, ...numbers) + 1,
      waiting: this.states.waitingFor('POLICY', id)
    };
  }

  /** Approved, and for some seconds not in effect. */
  private draftState(id: string, { state }: StoredDraft): StoredDraft['state'] {
    return this.states.company.approvals.isWaiting(id) ? 'APPROVED' : state;
  }

  handbook(person: ExamplePerson): readonly HandbookEntry[] {
    return this.inEffect().map(({ policy, version }) => ({ id: policy.id, title: version.text.title, version: version.version, effectiveFrom: version.effectiveFrom, confirmed: policy.readers.has(person.subject), mustConfirm: version.mustRead && !policy.readers.has(person.subject) }));
  }

  handbookPolicy(id: string, person: ExamplePerson): HandbookPolicy {
    const found = this.inEffect().find(({ policy }) => policy.id === id);

    if (!found) throw new Rejection(404, 'POLICY_NOT_FOUND', 'There is no policy in effect with this ID');

    const { policy, version } = found;
    const { title, purpose, scope, body } = version.text;

    return {
      id,
      version: version.version,
      owner: version.owner.name,
      effectiveFrom: version.effectiveFrom,
      text: { title, purpose: purpose ?? '', scope: scope ?? '', body: withoutControls(body) },
      confirmed: policy.readers.has(person.subject),
      changedStatements: changedRules(version, policy.versions[1])
    };
  }

  private inEffect() {
    return this.states.company.policies.all().flatMap((policy) => {
      const version = policy.retirement ? undefined : policy.versions.find(({ effectiveFrom }) => effectiveFrom <= toDay(this.states.now));

      return version ? [{ policy, version }] : [];
    });
  }

  private stateOf({ versions, retirement }: StoredPolicy): PolicySummary['state'] {
    const [version] = versions;

    if (retirement) return 'RETIRED';
    if (!version) return 'DRAFT';
    if (versions.every(({ effectiveFrom }) => effectiveFrom > toDay(this.states.now))) return 'SCHEDULED';

    return isOver(version.reviewBy, this.states.now) ? 'REVIEW_OVERDUE' : 'IN_EFFECT';
  }

  private draft(draft: StoredDraft, latest: PolicyVersion | undefined, person: ExamplePerson): PolicyDraft {
    const changedStatements = latest ? changesBetween(latest.text, draft.text).map(({ where }) => where).filter((where) => RULE.test(where)) : [];

    return { ...draft, emptyPlaces: emptyPlaces(draft), openQuestions: openQuestions(draft.text), changedStatements, suggestMustRead: changedStatements.length > 0 || !latest, ...this.approval(draft, person) };
  }

  private approval({ authors, state }: StoredDraft, person: ExamplePerson): Pick<PolicyDraft, 'mayApprove' | 'ownOnly' | 'blockedBy' | 'missingRole'> {
    const approvers = [...this.states.company.people.values()].filter(({ active, roles }) => active && roles.includes('APPROVER'));
    const others = approvers.filter(({ subject }) => !authors.some((author) => author.subject === subject)).map(({ name }) => name);
    const wrote = authors.some((author) => author.subject === person.subject);
    const may = person.roles.includes('APPROVER') && (!wrote || others.length === 0);

    return { mayApprove: may, ownOnly: may && wrote, blockedBy: wrote ? others : [], missingRole: state === 'WAITING_FOR_APPROVAL' ? missingApprover(approvers.map(({ id }) => id)) : null };
  }

  private statuses(version: PolicyVersion, earlier: PolicyVersion | undefined): readonly StatementStatus[] {
    const changed = changedRules(version, earlier);

    return statementsOf(version.text.body).map(({ id, controls }) => {
      const [controlId = null] = controls;
      const topic = controlId?.startsWith('task.') ? controlId.slice('task.'.length) : null;
      const task = topic && this.states.company.tasks.has(topic) ? this.states.company.task(topic) : null;

      return {
        statementId: id,
        proof: controlId ? this.states.summary(controlId).proof : null,
        status: controlId ? this.states.control(controlId) : null,
        controlId,
        intervalMonths: task?.intervalMonths ?? null,
        lastDoneAt: task?.completion?.doneAt ?? null,
        nextBy: task?.dueBy ?? null,
        changed: changed.includes(id)
      };
    });
  }
}

function changedRules(version: PolicyVersion, earlier: PolicyVersion | undefined): readonly string[] {
  return earlier ? changesBetween(earlier.text, version.text).map(({ where }) => where).filter((where) => RULE.test(where)) : [];
}

/** What the list of policies says about the draft, and who answers for the policy. */
function draftFacts(id: string, draft: StoredDraft | null, text: PolicyText): Pick<PolicySummary, 'summary' | 'rules' | 'blanks' | 'draftRevision' | 'areaId'> {
  return {
    summary: POLICY_TEMPLATES.find((template) => template.id === id)?.summary ?? null,
    rules: statementsOf((draft?.text ?? text).body).length,
    blanks: draft ? new Set(JSON.stringify(draft.text).match(/\[\[[^\]]*\]\]/g) ?? []).size : 0,
    draftRevision: draft?.revision ?? null,
    areaId: CONTROLS.find((control) => text.topics.some((topic) => control.id === `policy.${topic}`))?.owner ?? 'security'
  };
}

/** Rules of a template answer the questions by themselves. In a file a person has to confirm each sentence. */
export function openQuestions({ topics, answers, body }: PolicyText): readonly string[] {
  if (body.format === 'RULES') return [];

  return POLICY_TOPICS.filter(({ topic }) => topics.includes(topic)).flatMap(({ questions }) => questions.map(({ id }) => id)).filter((id) => !answers.some(({ questionId }) => questionId === id));
}

function withoutControls(body: PolicyBody): PolicyBody {
  if (body.format !== 'RULES') return body;

  return { ...body, sections: body.sections.map((section) => ({ ...section, statements: section.statements.map((statement) => ({ ...statement, controls: [] })) })) };
}
