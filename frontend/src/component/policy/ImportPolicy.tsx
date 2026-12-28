import { useRef, useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { MAX_POLICY_FILE_BYTES } from '../../constant/register.ts';
import { policyTopic, uploadedPolicyFile, type OwnerInput, type PolicyBody, type PolicyDetail, type PolicyText, type TopicAnswer } from '../../model/api.gen.ts';
import { api } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { createPolicy, saveAndSend } from '../../service/policies.ts';
import { say } from '../../service/toast.ts';
import { useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { checks, problemsOf } from '../../util/check.ts';
import { draftOf } from '../../util/policy.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useForm } from '../../util/useForm.ts';
import { useResource } from '../../util/useResource.ts';
import { PageTop } from '../common/PageTop.tsx';
import { Checks, Options, TextField } from '../form/Fields.tsx';
import { Form, FormFailure } from '../form/Form.tsx';
import { PersonField } from '../form/PersonField.tsx';
import { QuestionList } from './QuestionList.tsx';

const TOPICS = array(policyTopic);
const AUDIENCES = ['EVERYBODY', 'ENGINEERS', 'OWNERS'] as const;
const MARKDOWN = /\.(?:md|markdown|txt)$/i;
const ACCEPTED = '.pdf,.docx,.md,.markdown,.txt';
const EXTENSION = /\.[a-z0-9]+$/i;

type Input = {
  readonly body: PolicyBody | null;
  readonly fileName: string;
  readonly title: string;
  readonly topics: readonly string[];
  readonly found: readonly TopicAnswer[];
  readonly answers: readonly TopicAnswer[];
  readonly audience: PolicyText['audience'];
  readonly owner: OwnerInput;
};

/** @param policy an earlier policy that gets a new file, or null for a new one */
export function ImportPolicy({ policy }: { readonly policy: PolicyDetail | null }) {
  const words = text.policyForm;
  const myself = useMyself();
  const topics = useResource(API.policyTopics, TOPICS).data ?? [];
  const check = checks(text.problem, toDay(Date.now()));
  const draft = policy && draftOf(policy, Date.now());
  const earlier = draft?.text;
  const back = () => openPage('policies', policy ? { id: policy.id } : {});
  const form = useForm<Input>({
    name: `import-policy/${policy?.id ?? ''}`,
    initial: {
      revision: draft?.revision ?? 0,
      by: '',
      value: {
        body: null,
        fileName: '',
        title: earlier?.title ?? '',
        topics: earlier?.topics ?? [],
        found: [],
        answers: [],
        audience: earlier?.audience ?? 'EVERYBODY',
        owner: draft?.owner ?? myself
      }
    },
    check: ({ body, title, owner }) => problemsOf({ body: check.chosen(body), title: check.name(title), owner: check.name(owner.name) }),
    async save(input, revision) {
      if (!input.body) return;

      const { body, title, topics: chosen, answers, audience, owner } = input;
      const content: PolicyText = { topics: chosen, answers, audience, title: title.trim(), purpose: earlier?.purpose ?? null, scope: earlier?.scope ?? null, body };
      const id = policy?.id ?? (await createPolicy({ text: content, owner })).id;

      if (draft) {
        await saveAndSend(id, { ...draft, revision, text: content, owner, changeSummary: draft.changeSummary || words.newFile });
        say(text.policies.sent);
      }

      openPage('policies', { id });
    },
    onCancel: back
  });
  const { value, problems, set } = form;
  const own = topics.filter(({ topic }) => value.topics.includes(topic));
  const here = policy ? words.newFile : words.importFile;

  return (
    <>
      <PageTop title={here} crumbs={[[text.policies.title, pathOf('policies')], policy ? [earlier?.title ?? '', pathOf('policies', { id: policy.id })] : [words.newTitle, pathOf('new', { id: 'policy' })]]} here={here} />
      <Form form={form} action={policy ? text.policies.send : words.save}>
        <FileField
          fileName={value.fileName}
          topics={value.topics}
          problem={problems.body}
          onFile={({ body, fileName, topics: suggested, found }) => set({ body, fileName, found, answers: [], topics: suggested, title: value.title || fileName.replace(EXTENSION, '') })}
        />
        {value.body && (
          <>
            <TextField label={words.name} value={value.title} problem={problems.title} onChange={(title) => set({ title })} />
            <Checks label={words.topics} value={value.topics} options={topics.map(({ topic, title }) => [topic, title])} onChange={(chosen) => set({ topics: chosen })} />
            {own.length > 0 && (
              <fieldset>
                <legend>{text.policyQuestions.title}</legend>
                <QuestionList topics={own} found={value.found} answers={value.answers} body={value.body} onChange={(answers) => set({ answers })} />
              </fieldset>
            )}
            <Options label={words.audience} value={value.audience} options={AUDIENCES.map((audience) => [audience, words.audiences[audience]])} onChange={(audience) => set({ audience })} />
            <PersonField label={text.owner.who} value={value.owner} problem={problems.owner} onChange={(owner) => set({ owner })} />
          </>
        )}
      </Form>
    </>
  );
}

type ReadFile = { readonly body: PolicyBody; readonly fileName: string; readonly topics: readonly string[]; readonly found: readonly TopicAnswer[] };
type FileFieldProps = { readonly fileName: string; readonly topics: readonly string[]; readonly problem?: string; onFile(file: ReadFile): void };

/** Markdown becomes a text that people can change here. Any other file is stored as it is, and the server looks for answers in it. */
function FileField({ fileName, topics, problem, onFile }: FileFieldProps) {
  const words = text.policyForm;
  const picker = useRef<HTMLInputElement>(null);
  const action = useAction();
  const [tooLarge, setTooLarge] = useState(false);

  function choose(file: File | undefined) {
    if (!file) return;

    setTooLarge(file.size > MAX_POLICY_FILE_BYTES);

    if (file.size > MAX_POLICY_FILE_BYTES) return;

    void action.run(async () => {
      if (MARKDOWN.test(file.name)) return onFile({ body: { format: 'DOCUMENT', markdown: await file.text() }, fileName: file.name, topics, found: [] });

      const query = new URLSearchParams({ name: file.name, topics: topics.join(',') });
      const { file: stored, suggestedTopics, answers } = await api.upload(`${API.policyFiles}?${query}`, uploadedPolicyFile, file);

      onFile({ body: { format: 'FILE', ...stored }, fileName: file.name, topics: suggestedTopics, found: answers });
    });
  }

  return (
    <div>
      <button type="button" class="drop" disabled={action.busy} onClick={() => picker.current?.click()}>
        <span>{action.busy ? text.file.reading : fileName || text.file.choose}</span>
        <span class="hint">{words.fileHint}</span>
      </button>
      <input ref={picker} type="file" class="visually-hidden" tabIndex={-1} accept={ACCEPTED} aria-label={text.file.choose} onChange={(event) => choose(event.currentTarget.files?.[0])} />
      {(tooLarge || problem) && (
        <p class="problem" role="alert">
          {tooLarge ? words.fileTooLarge : problem}
        </p>
      )}
      <FormFailure failure={action.failure} />
    </div>
  );
}
