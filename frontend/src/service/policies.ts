import { API } from '../constant/api.ts';
import { createdItems, filledBlanks, policyApprovalResult, policyDetail, type BlankValue, type NewPolicy, type PolicyDetail, type PolicyDraftInput, type PolicyToApprove } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { RequestFailure } from '../model/failure.ts';
import { Proposed } from './ApiClient.ts';
import { api, recordAtOnce, remove } from './application.ts';

export function createPolicy(policy: NewPolicy): Promise<PolicyDetail> {
  return recordAtOnce('POST', API.policies, policyDetail, policy);
}

export function saveDraft(id: string, draft: PolicyDraftInput): Promise<PolicyDetail> {
  return recordAtOnce('PUT', itemPath(API.policies, id, 'draft'), policyDetail, draft);
}

export function submitDraft(id: string, revision: number): Promise<PolicyDetail> {
  return recordAtOnce('POST', itemPath(API.policies, id, 'draft', 'submission'), policyDetail, { revision });
}

/** Saves while somebody writes. Nothing else on the page asks again after each sentence. */
export async function storeDraft(id: string, draft: PolicyDraftInput): Promise<PolicyDetail> {
  const answer = await api.change('PUT', itemPath(API.policies, id, 'draft'), policyDetail, draft);

  if (answer instanceof Proposed) throw new RequestFailure('unreadable');

  return answer;
}

/** An empty place would be refused, so such a text stays a draft. */
export async function saveAndSend(id: string, draft: PolicyDraftInput): Promise<PolicyDetail> {
  const saved = await saveDraft(id, draft);

  return saved.draft && saved.draft.emptyPlaces.length === 0 ? submitDraft(id, saved.draft.revision) : saved;
}

/** Drafts of all templates that nobody uses yet. */
export function writeUsualPolicies() {
  return recordAtOnce('POST', API.usualPolicies, createdItems, {});
}

export function fillBlanks(values: readonly BlankValue[]) {
  return recordAtOnce('PUT', API.policyBlanks, filledBlanks, { values });
}

/** For 30 seconds nothing takes effect. A changed draft is refused, and the others go on. */
export function approvePolicies(policies: readonly PolicyToApprove[]) {
  return recordAtOnce('POST', API.policyApprovals, policyApprovalResult, { policies });
}

/** Stops an approval, or removes one that failed from the list. */
export function removeApproval(id: string): Promise<void> {
  return remove(itemPath(API.policyApprovals, id));
}
