import { API } from '../../constant/api.ts';
import { policyDetail, policySummary, policyTemplate, type PolicyTemplate } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { missingTemplates } from '../../util/policy.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { ImportPolicy } from '../policy/ImportPolicy.tsx';
import { OwnPolicy } from '../policy/OwnPolicy.tsx';
import { TemplateView } from '../policy/TemplateView.tsx';

const TEMPLATES = array(policyTemplate);
const POLICIES = array(policySummary);
const OWN = 'own';
const FILE = 'file';
/** A new file for a policy that already exists. */
const FILE_OF = 'file:';

/** @param choice a template, a topic that somebody came from, or one of the two ways to bring an own text */
export function NewPolicyPage({ choice }: { readonly choice: string }) {
  const words = text.policyForm;
  const templates = useResource(API.policyTemplates, TEMPLATES);
  const policies = useResource(API.policies, POLICIES).data ?? [];

  if (choice === OWN) return <OwnPolicy />;
  if (choice === FILE) return <ImportPolicy policy={null} />;
  if (choice.startsWith(FILE_OF)) return <NextFile id={choice.slice(FILE_OF.length)} />;

  return (
    <Answer state={templates}>
      {(all) => {
        const template = all.find(({ id, text: { topics } }) => id === choice || topics.includes(choice));

        if (template) return <TemplateView template={template} />;

        const missing = missingTemplates(all, policies);

        return (
          <>
            <PageTop title={words.newTitle} crumbs={[[text.policies.title, pathOf('policies')]]} here={words.newTitle} />
            <Lines label={words.newTitle}>
              <Line name="template/file" to={pathOf('new', { id: 'policy', query: FILE })} start={<Icon name="files" />} title={words.importFile} detail={words.importHint} />
              <Line name="template/own" to={pathOf('new', { id: 'policy', query: OWN })} start={<Icon name="paper" />} title={words.own} />
            </Lines>
            <Templates templates={missing.filter(({ first }) => first)} title={words.first} />
            <Templates templates={missing.filter(({ first }) => !first)} title={words.more} />
          </>
        );
      }}
    </Answer>
  );
}

function NextFile({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.policies, id), policyDetail)}>{(policy) => <ImportPolicy policy={policy} />}</Answer>;
}

function Templates({ templates, title }: { readonly templates: readonly PolicyTemplate[]; readonly title: string }) {
  if (templates.length === 0) return null;

  return (
    <Section title={title}>
      <Lines label={title}>
        {templates.map(({ id, summary, text }) => (
          <Line key={id} name={`template/${id}`} to={pathOf('new', { id: 'policy', query: id })} start={<Icon name="document" />} title={text.title} detail={summary} />
        ))}
      </Lines>
    </Section>
  );
}
