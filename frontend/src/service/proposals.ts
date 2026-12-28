import { API } from '../constant/api.ts';
import { decisionResult, type DecisionResult, type ProposalDecisionInput } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { array } from '../util/schema.ts';
import { recordAtOnce, remove } from './application.ts';

const RESULTS = array(decisionResult);

/** Each proposal succeeds or fails alone. The answer has only those that still wait. */
export async function answerProposals(decisions: readonly ProposalDecisionInput[]): Promise<readonly DecisionResult[]> {
  const results = await recordAtOnce('POST', `${API.proposals}/decisions`, RESULTS, { decisions });

  return results.filter(({ done }) => !done);
}

export function takeBack(id: string): Promise<void> {
  return remove(itemPath(API.proposals, id));
}
