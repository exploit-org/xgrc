import { API } from '../constant/api.ts';
import { policyApproval, type PolicyApproval } from '../model/api.gen.ts';
import { useUser } from '../service/user.ts';
import { array } from './schema.ts';
import { useResource } from './useResource.ts';

const APPROVALS = array(policyApproval);
const NONE: readonly PolicyApproval[] = [];

/** Approvals of the signed-in person. The server keeps them and their time, so a reload changes nothing. */
export function usePolicyApprovals(): { readonly running: readonly PolicyApproval[]; readonly failed: readonly PolicyApproval[]; reload(): void } {
  const isApprover = useUser().roles.includes('APPROVER');
  const { data, reload } = useResource(isApprover ? API.policyApprovals : null, APPROVALS);
  const mine = (data ?? NONE).filter((approval) => approval.mine);
  const isRunning = ({ policies }: PolicyApproval) => policies.some(({ state }) => state === 'WAITING');

  return { running: mine.filter(isRunning), failed: mine.filter((approval) => !isRunning(approval)), reload };
}
