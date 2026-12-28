import { API } from '../../constant/api.ts';
import { policyTopic, type PolicyBody } from '../../model/api.gen.ts';
import { openPage } from '../../service/pages.ts';
import { createPolicy } from '../../service/policies.ts';
import { useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { checks, problemsOf } from '../../util/check.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useForm } from '../../util/useForm.ts';
import { useResource } from '../../util/useResource.ts';
import { PageTop } from '../common/PageTop.tsx';
import { Options, TextField } from '../form/Fields.tsx';
import { Form } from '../form/Form.tsx';
import { ManyOf } from '../form/ManyOf.tsx';

const TOPICS = array(policyTopic);
const FORMATS = ['RULES', 'DOCUMENT'] as const;

type Input = { readonly title: string; readonly topics: readonly string[]; readonly format: (typeof FORMATS)[number] };

/** A name is enough. Everything else is written in the editor. */
export function OwnPolicy() {
  const words = text.policyForm;
  const owner = useMyself();
  const topics = useResource(API.policyTopics, TOPICS).data ?? [];
  const check = checks(text.problem, toDay(Date.now()));
  const form = useForm<Input>({
    name: 'new-policy',
    initial: { revision: 0, by: '', value: { title: '', topics: [], format: 'RULES' } },
    check: ({ title }) => problemsOf({ title: check.name(title) }),
    async save({ title, topics: chosen, format }) {
      const { id } = await createPolicy({ text: { topics: chosen, answers: [], audience: 'EVERYBODY', title: title.trim(), purpose: null, scope: null, body: bodyOf(format, title.trim()) }, owner });

      openPage('policies', { id, part: 'edit' });
    },
    onCancel: () => openPage('policies')
  });
  const { value, problems, set } = form;

  return (
    <>
      <PageTop title={words.own} crumbs={[[text.policies.title, pathOf('policies')], [words.newTitle, pathOf('new', { id: 'policy' })]]} here={words.own} />
      <Form form={form} action={words.write}>
        <TextField label={words.name} value={value.title} problem={problems.title} onChange={(title) => set({ title })} />
        <Options label={words.format} value={value.format} options={FORMATS.map((format) => [format, words.formats[format]])} onChange={(format) => set({ format })} />
        <ManyOf label={words.topics} items={topics.map(({ topic, title }) => ({ id: topic, name: title }))} value={value.topics} onChange={(chosen) => set({ topics: chosen })} />
      </Form>
    </>
  );
}

/** The server keeps no document without a word, so it starts with its name. */
function bodyOf(format: Input['format'], title: string): PolicyBody {
  return format === 'RULES' ? { format, sections: [] } : { format, markdown: `# ${title}\n` };
}
