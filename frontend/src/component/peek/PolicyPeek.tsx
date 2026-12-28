import { API } from '../../constant/api.ts';
import { policyDetail, policySummary, type PolicyDetail } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { array } from '../../util/schema.ts';
import { COLOR_OF } from '../../util/square.ts';
import { formatDay } from '../../util/time.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { Icon } from '../common/Icon.tsx';
import { Mark } from '../common/Square.tsx';
import { PolicyChanges } from '../policy/PolicyChanges.tsx';
import { PeekFrame } from './PeekFrame.tsx';

const POLICIES = array(policySummary);

/** The state, the owner and what changed. The rules have their own page. */
export function PolicyPeek({ id }: { readonly id: string }) {
  const state = useResource(itemPath(API.policies, id), policyDetail);
  const source = state.data?.current ?? state.data?.draft;

  return (
    <PeekFrame peek={{ kind: 'policy', id }} icon={<Icon name="document" />} title={source?.text.title ?? ''}>
      <Answer state={state}>{(policy) => <Content policy={policy} />}</Answer>
    </PeekFrame>
  );
}

function Content({ policy: { id, versions, draft, statements } }: { readonly policy: PolicyDetail }) {
  const words = text.policies;
  const [latest] = versions;
  const source = latest ?? draft;
  const summary = useResource(API.policies, POLICIES).data?.find((item) => item.id === id);
  const broken = statements.filter(({ status }) => status === 'BROKEN');

  if (!source) return null;

  return (
    <>
      <p>{source.text.purpose}</p>
      <Facts>
        <Fact name={text.common.owner}>
          <OwnerName owner={source.owner ?? summary?.owner ?? null} asked={source.owner !== null && summary?.ownOwner !== null} />
        </Fact>
        {latest && <Fact name={words.version(latest.version)}>{latest.changeSummary}</Fact>}
        {latest && <Fact name={text.policyForm.reviewBy}>{formatDay(latest.reviewBy)}</Fact>}
        {broken.length > 0 && (
          <Fact name={words.broken(broken.length)}>
            <Mark color={COLOR_OF.BROKEN} /> {broken.map(({ statementId }) => statementId).join(', ')}
          </Fact>
        )}
      </Facts>
      {draft && (
        <section class="section">
          <h2>{latest ? words.whatChanged : words.states.draft}</h2>
          {latest && <PolicyChanges before={latest.text} after={draft.text} summary={draft.changeSummary} />}
        </section>
      )}
    </>
  );
}
