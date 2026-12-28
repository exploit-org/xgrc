import { API } from '../../constant/api.ts';
import { riskSummary, riskTemplate, type RiskSummary, type RiskTemplate } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { NewRiskForm } from '../risk/NewRiskForm.tsx';

const TEMPLATES = array(riskTemplate);
const RISKS = array(riskSummary);
/** A risk that no template describes. */
const OWN = 'own';

/** First what can happen, and then a few questions about it. */
export function NewRiskPage({ choice }: { readonly choice: string }) {
  const words = text.newRisk;
  const templates = useResource(API.riskTemplates, TEMPLATES);
  const risks = useResource(API.risks, RISKS).data ?? [];

  return (
    <Answer state={templates}>
      {(all) => {
        const template = all.find(({ id }) => id === choice) ?? null;

        if (template || choice === OWN) return <NewRiskForm template={template} />;

        return (
          <>
            <PageTop title={words.title} crumbs={[[text.risks.title, pathOf('risks')]]} here={words.title} />
            <Templates templates={all.filter(({ first }) => first)} risks={risks} label={words.first} />
            <Section title={words.more}>
              <Templates templates={all.filter(({ first }) => !first)} risks={risks} label={words.more} />
              <Lines label={words.own}>
                <Line name="template/own" to={pathOf('new', { id: 'risk', query: OWN })} start={<Icon name="risk" />} title={words.own} />
              </Lines>
            </Section>
          </>
        );
      }}
    </Answer>
  );
}

function Templates({ templates, risks, label }: { readonly templates: readonly RiskTemplate[]; readonly risks: readonly RiskSummary[]; readonly label: string }) {
  const words = text.newRisk;

  return (
    <Lines label={label}>
      {templates.map(({ id, title, description }) => {
        const known = risks.find((risk) => risk.title === title);

        return (
          <Line
            key={id}
            name={`template/${id}`}
            to={known ? pathOf('risks', { id: known.id }) : pathOf('new', { id: 'risk', query: id })}
            faded={known !== undefined}
            start={<Icon name="risk" />}
            title={title}
            detail={description}
            end={known && words.known}
          />
        );
      })}
    </Lines>
  );
}
