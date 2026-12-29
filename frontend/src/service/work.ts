import { API } from '../constant/api.ts';
import { accessReviewDetail, assignmentResult, computer, createdItems, systemDetail, type AssignmentResult, type WorkCall } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { array } from '../util/schema.ts';
import { record, recordAtOnce } from './application.ts';
import { answerProposals } from './proposals.ts';

const ASSIGNMENTS = array(assignmentResult);

/** What happened after one click. WAITING needs a second person, and the interface says so by itself. */
export type Outcome =
  | { readonly kind: 'DONE' | 'WAITING' | 'NOTHING_LEFT' }
  | { readonly kind: 'REFUSED'; readonly code: string; readonly details: string }
  /** Each account succeeds or fails alone. */
  | { readonly kind: 'SOME_FAILED'; readonly failed: readonly AssignmentResult[] };

const DONE: Outcome = { kind: 'DONE' };

/** Makes exactly the call that the server has prepared. The page needs no knowledge of its own about it. */
export async function perform(call: WorkCall): Promise<Outcome> {
  switch (call.operation) {
    case 'addAssets':
      return outcomeOf(await record('POST', itemPath(API.systems, call.systemId, 'assets'), systemDetail, call.body));
    case 'createComputer':
      return outcomeOf(await record('POST', API.computers, computer, call.body));
    case 'changeComputer':
      return outcomeOf(await record('PUT', itemPath(API.computers, call.computerId), computer, call.body));
    case 'startAccessReview':
      return outcomeOf(await record('POST', API.accessReviews, accessReviewDetail, call.body));
    case 'addUsualRisks':
      return create(API.usualRisks);
    case 'scheduleUsualTasks':
      return create(API.usualTasks);
    case 'writeUsualPolicies':
      return create(API.usualPolicies);
    case 'assignAccounts': {
      const failed = (await recordAtOnce('POST', API.accountAssignments, ASSIGNMENTS, call.body)).filter(({ done, proposal }) => !done && proposal === null);

      return failed.length > 0 ? { kind: 'SOME_FAILED', failed } : DONE;
    }
    case 'decideProposals': {
      const [refused] = await answerProposals(call.body.decisions);

      return refused ? { kind: 'REFUSED', code: refused.code ?? '', details: refused.details ?? '' } : DONE;
    }
  }
}

function outcomeOf(answer: unknown): Outcome {
  return answer === null ? { kind: 'WAITING' } : DONE;
}

/** It can be repeated, because what exists stays. Then nothing is created. */
async function create(path: string): Promise<Outcome> {
  const { items } = await recordAtOnce('POST', path, createdItems, {});

  return items.length > 0 ? DONE : { kind: 'NOTHING_LEFT' };
}
