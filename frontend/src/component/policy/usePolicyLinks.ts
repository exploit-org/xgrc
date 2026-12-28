import { API } from '../../constant/api.ts';
import { policySummary, policyTemplate } from '../../model/api.gen.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import type { FindPolicy } from '../common/RuleText.tsx';

const POLICIES = array(policySummary);
const TEMPLATES = array(policyTemplate);

/** A reference in a rule leads to the other policy, or to its template when nobody has written it. */
export function usePolicyLinks(): FindPolicy {
  const policies = useResource(API.policies, POLICIES).data ?? [];
  const templates = useResource(API.policyTemplates, TEMPLATES).data ?? [];

  return (id, rule) => {
    const policy = policies.find((item) => item.id === id);
    const template = templates.find((item) => item.id === id);

    if (policy) return { title: policy.title, to: pathOf('policies', { id, rule }) };

    return template ? { title: template.text.title, to: pathOf('new', { id: 'policy', query: id }) } : null;
  };
}
