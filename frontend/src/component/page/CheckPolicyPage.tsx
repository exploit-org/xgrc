import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { policyDetail, policyTopic, type PolicyDetail, type TopicAnswer } from '../../model/api.gen.ts';
import { openPage } from '../../service/pages.ts';
import { saveAndSend } from '../../service/policies.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { draftOf } from '../../util/policy.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { QuestionList } from '../policy/QuestionList.tsx';

const TOPICS = array(policyTopic);

/** Shows where a document answers what an auditor asks. */
export function CheckPolicyPage({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.policies, id), policyDetail)}>{(policy) => <Check policy={policy} />}</Answer>;
}

function Check({ policy }: { readonly policy: PolicyDetail }) {
  const words = text.policyQuestions;
  const topics = useResource(API.policyTopics, TOPICS);
  const draft = draftOf(policy, Date.now());
  const action = useAction();
  const [answers, setAnswers] = useState<readonly TopicAnswer[]>(draft?.text.answers ?? []);

  if (!draft) return null;

  const save = () =>
    action.run(async () => {
      await saveAndSend(policy.id, { ...draft, text: { ...draft.text, answers }, changeSummary: draft.changeSummary || words.summary });
      say(text.policies.sent);
      openPage('policies', { id: policy.id });
    });

  return (
    <>
      <PageTop title={words.title} crumbs={[[text.policies.title, pathOf('policies')], [draft.text.title, pathOf('policies', { id: policy.id })]]} here={words.title} />
      <Answer state={topics}>{(all) => <QuestionList topics={all.filter(({ topic }) => draft.text.topics.includes(topic))} found={[]} answers={answers} body={draft.text.body} onChange={setAnswers} />}</Answer>
      <FormFailure failure={action.failure} />
      <div class="foot">
        <button type="button" class="button button-main" disabled={action.busy} onClick={() => void save()}>
          {text.policies.send}
        </button>
        <button type="button" class="button" onClick={() => openPage('policies', { id: policy.id })}>
          {text.common.cancel}
        </button>
      </div>
    </>
  );
}
