import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import { policyDetail, policySummary, policyTemplate, type PolicySummary } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { writeUsualPolicies } from '../../service/policies.ts';
import { say } from '../../service/toast.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { applyFilters, choicesOf, hasWords, type Filter } from '../../util/filters.ts';
import { ownerChoice } from '../../util/owner.ts';
import { missingTemplates, NEEDS_ACTION, POLICY_COLORS, stateOf, type PolicyState } from '../../util/policy.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useAhead } from '../../util/useAhead.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Icon } from '../common/Icon.tsx';
import { Link } from '../common/Link.tsx';
import { FilterBar } from '../common/FilterBar.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { FormFailure } from '../form/Form.tsx';
import { FailedApprovals } from '../policy/FailedApprovals.tsx';
import { Decides, FillIn } from '../policy/WaitsFor.tsx';
import { ApprovePoliciesPage } from './ApprovePoliciesPage.tsx';
import { BlanksPage } from './BlanksPage.tsx';

const POLICIES = array(policySummary);
const FOLD = { most: 15, first: 12 };
const TEMPLATES = array(policyTemplate);

/** The blanks and the approval are steps of all policies together. */
export function PoliciesPage({ route }: { readonly route: Route }) {
  if (route.tab === 'blanks') return <BlanksPage wanted={route.rule} />;

  return route.tab === 'approve' ? <ApprovePoliciesPage /> : <PolicyList route={route} />;
}

function PolicyList({ route }: { readonly route: Route }) {
  const words = text.policies;
  const lead = useLead();
  const templates = useResource(API.policyTemplates, TEMPLATES).data ?? [];

  return (
    <>
      <PageTop title={words.title}>
        {lead && (
          <Link class="button" to={pathOf('new', { id: 'policy' })}>
            {words.add}
          </Link>
        )}
      </PageTop>
      <FailedApprovals />
      <Answer state={useResource(API.policies, POLICIES)}>
        {(policies) => {
          const current = policies.filter(({ state }) => state !== 'RETIRED');
          const filters = filtersOf(current);
          const found = applyFilters(current, filters, route.filters).filter(({ title, owner }) => hasWords([title, owner?.name], route.query));
          const having = (...states: readonly PolicyState[]) => found.filter((policy) => states.includes(stateOf(policy)));
          const [blanks, approved, waiting, action, inEffect] = [having('blanks'), having('approved'), having('waiting'), having(...NEEDS_ACTION), having('inEffect', 'scheduled')];
          const isFiltered = found.length < current.length;
          const missing = isFiltered ? [] : missingTemplates(templates, policies);

          return (
            <>
              <FilterBar route={route} filters={filters} total={current.length} />
              {isFiltered && found.length === 0 && <p class="empty">{text.common.noMatch}</p>}
              <PolicyGroup title={words.groups.blanks} policies={blanks} action={<FillIn />} />
              <PolicyGroup title={words.groups.approved} policies={approved} />
              <PolicyGroup title={words.groups.waiting} policies={waiting} action={<Decides />} />
              {action.length > 0 && (
                <Section title={words.groups.action} count={action.length}>
                  <PolicyLines policies={action} label={words.groups.action} />
                </Section>
              )}
              {inEffect.length > 0 && (
                <Section title={words.groups.inEffect} count={inEffect.length}>
                  <PolicyLines policies={inEffect} label={words.groups.inEffect} />
                </Section>
              )}
              {missing.length > 0 && (
                <Section title={words.groups.missing} count={missing.length} action={lead && <WriteAll count={missing.length} />}>
                  <Lines label={words.groups.missing}>
                    {missing.map(({ id, text: { title }, summary }) => (
                      <Line key={id} name={`template/${id}`} to={lead ? pathOf('new', { id: 'policy', query: id }) : undefined} faded start={<Icon name="document" />} title={title} detail={summary} />
                    ))}
                  </Lines>
                </Section>
              )}
            </>
          );
        }}
      </Answer>
    </>
  );
}

type PolicyGroupProps = { readonly title: string; readonly policies: readonly PolicySummary[]; readonly action?: ComponentChildren };

/** Policies on their way: what each is about, and what is still open in it. */
function PolicyGroup({ title, policies, action }: PolicyGroupProps) {
  const words = text.policies;

  if (policies.length === 0) return null;

  return (
    <Section title={title} count={policies.length} action={action}>
      <Lines class="lines policy-lines" label={title}>
        {policies.map((policy) => (
          <Line key={policy.id} name={`policy/${policy.id}`} to={pathOf('policies', { id: policy.id })} start={<Mark color={POLICY_COLORS[stateOf(policy)]} />} title={policy.title} detail={policy.summary ?? ''} end={policy.blanks > 0 ? words.blanks(policy.blanks) : policy.rules > 0 && words.rules(policy.rules)} />
        ))}
      </Lines>
    </Section>
  );
}

/** One click for a company that has no policies yet. The blanks are filled in once for all of them. */
function WriteAll({ count }: { readonly count: number }) {
  const words = text.policies;
  const action = useAction();
  const write = () =>
    action.run(async () => {
      const { items } = await writeUsualPolicies();

      say(words.written(items.length));
    });

  return (
    <>
      <button type="button" class="button" disabled={action.busy} onClick={() => void write()}>
        {words.writeAll(count)}
      </button>
      <FormFailure failure={action.failure} />
    </>
  );
}

function filtersOf(policies: readonly PolicySummary[]): readonly Filter<PolicySummary>[] {
  const words = text.policies;
  const states = [...new Set(policies.map(stateOf))];

  return [
    { id: 'state', name: text.control.state, choices: states.map((id) => ({ id, name: words.states[id] })), matches: (policy, choice) => stateOf(policy) === choice },
    { id: 'owner', name: text.common.owner, choices: choicesOf(policies, ({ owner }) => ownerChoice(owner)), matches: ({ owner }, choice) => ownerChoice(owner).id === choice }
  ];
}

function PolicyLines({ policies, label }: { readonly policies: readonly PolicySummary[]; readonly label: string }) {
  const words = text.policies;
  const ahead = useAhead(API.policies, policyDetail);
  const { shown, more } = useFold(policies, false, FOLD);

  function detailOf(policy: PolicySummary): string {
    const { contradictions, openQuestions, confirmations, version } = policy;

    return [words.states[stateOf(policy)], openQuestions > 0 && words.openQuestions(openQuestions), contradictions > 0 && words.broken(contradictions), version !== null && confirmations > 0 && words.read(confirmations)].filter(Boolean).join(', ');
  }

  return (
    <>
    <Lines label={label} shift={shown.map(({ id }) => id).join()}>
      {shown.map((policy) => (
        <Line
          key={policy.id}
          name={`policy/${policy.id}`}
          peek={{ kind: 'policy', id: policy.id }}
          ahead={ahead(policy.id)}
          start={<Mark color={policy.contradictions > 0 ? 'bad' : POLICY_COLORS[stateOf(policy)]} />}
          title={policy.title}
          detail={detailOf(policy)}
          end={<OwnerPicture owner={policy.owner} asked={policy.ownOwner !== null} />}
        />
      ))}
    </Lines>
    {more}
    </>
  );
}
