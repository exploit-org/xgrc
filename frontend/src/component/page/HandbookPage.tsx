import { API } from '../../constant/api.ts';
import { handbookEntry, handbookPolicy, type HandbookEntry, type HandbookPolicy, type PolicyBody } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useMarkedRule } from '../../util/useMarkedRule.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Link } from '../common/Link.tsx';
import { Markdown } from '../common/Markdown.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { ReferenceContext, RuleText, type FindPolicy } from '../common/RuleText.tsx';
import { Mark } from '../common/Square.tsx';
import { FormFailure } from '../form/Form.tsx';
import { DownloadFile } from '../policy/PolicyBodyView.tsx';

const ENTRIES = array(handbookEntry);

/** The rules in effect for everybody. Nothing here names a control or a standard. */
export function HandbookPage({ id, rule }: { readonly id: string; readonly rule: string }) {
  const words = text.handbook;

  return (
    <Answer state={useResource(API.handbook, ENTRIES)}>
      {(entries) => {
        const chosen = entries.find((entry) => entry.id === id) ?? (id === '' ? entries.toSorted((a, b) => Number(b.mustConfirm) - Number(a.mustConfirm))[0] : undefined);

        if (!chosen)
          return (
            <>
              <PageTop title={words.title} />
              <p class="dim">{id ? text.failure.notFound : words.empty}</p>
            </>
          );

        return (
          <div class="handbook">
            <nav aria-label={words.title}>
              {entries.map((entry) => (
                <Link key={entry.id} class="handbook-link" to={pathOf('handbook', { id: entry.id })} current={entry.id === chosen.id}>
                  <Mark color={entry.mustConfirm ? 'wait' : 'ok'} />
                  <span>{entry.title}</span>
                  {entry.mustConfirm && <span class="visually-hidden">{words.notRead}</span>}
                </Link>
              ))}
            </nav>
            <ReferenceContext.Provider value={findIn(entries)}>
              <Policy key={chosen.id} entry={chosen} rule={rule} />
            </ReferenceContext.Provider>
          </div>
        );
      }}
    </Answer>
  );
}

function findIn(entries: readonly HandbookEntry[]): FindPolicy {
  return (id, rule) => {
    const entry = entries.find((other) => other.id === id);

    return entry ? { title: entry.title, to: pathOf('handbook', { id, rule }) } : null;
  };
}

function Policy({ entry, rule }: { readonly entry: HandbookEntry; readonly rule: string }) {
  return <Answer state={useResource(itemPath(API.handbook, entry.id), handbookPolicy)}>{(policy) => <PolicyText policy={policy} mustConfirm={entry.mustConfirm} rule={rule} />}</Answer>;
}

function PolicyText({ policy, mustConfirm, rule }: { readonly policy: HandbookPolicy; readonly mustConfirm: boolean; readonly rule: string }) {
  const words = text.handbook;
  const { version, owner, confirmed, changedStatements } = policy;
  const { title, purpose, scope, body } = policy.text;

  return (
    <article>
      <PageTop title={title} lead={words.version(version, owner)} />
      {mustConfirm && changedStatements.length > 0 && <p class="open-question">{words.changed(changedStatements)}</p>}
      {purpose && (
        <p class="purpose">
          <RuleText source={purpose} />
        </p>
      )}
      {scope && (
        <p class="dim">
          <RuleText source={scope} />
        </p>
      )}
      <Body body={body} policyId={policy.id} rule={rule} changed={mustConfirm ? changedStatements : []} />
      {mustConfirm ? <Confirmation policy={policy} /> : confirmed && <p class="hint after-lines">{words.confirmed}</p>}
    </article>
  );
}

/** Asked only when somebody decided that this version has to be read. */
function Confirmation({ policy: { id, version } }: { readonly policy: HandbookPolicy }) {
  const words = text.handbook;
  const action = useAction();
  const confirm = () => action.run(async () => void (await record('POST', itemPath(API.handbook, id, 'confirmation'), handbookPolicy, { version })));

  return (
    <div class="sign">
      <span>{words.please}</span>
      <button type="button" class="button button-main" disabled={action.busy} onClick={() => void confirm()}>
        {words.confirm}
      </button>
      <FormFailure failure={action.failure} />
    </div>
  );
}

type BodyProps = { readonly body: PolicyBody; readonly policyId: string; readonly rule: string; readonly changed: readonly string[] };

function Body({ body, policyId, rule, changed }: BodyProps) {
  const words = text.handbook;
  const rules = useMarkedRule(rule);

  if (body.format === 'DOCUMENT') return <Markdown source={body.markdown} />;
  if (body.format === 'FILE')
    return (
      <>
        <p class="lead">{words.file}</p>
        <DownloadFile name={body.name} path={itemPath(API.handbook, policyId, 'file')} />
      </>
    );

  return (
    <div ref={rules}>
      {body.sections.map((section) => (
        <section key={section.title} class="section">
          <h2>{section.title}</h2>
          {section.why && <p class="lead">{section.why}</p>}
          {section.statements.map((statement) => (
            <article key={statement.id} class="rule" data-marked={statement.id === rule || undefined} data-changed={changed.includes(statement.id) || undefined}>
              <span class="rule-id">{statement.id}</span>
              <div>
                <p class="rule-text">
                  <RuleText source={statement.text} />
                </p>
                {statement.howTo && (
                  <p class="hint">
                    <HowToLink title={statement.howTo.title} location={statement.howTo.location} />
                  </p>
                )}
              </div>
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}

const WEB_ADDRESS = /^https?:\/\//;

function HowToLink({ title, location }: { readonly title: string; readonly location: string }) {
  if (!WEB_ADDRESS.test(location)) return <>{`${title}: ${location}`}</>;

  return (
    <a class="link" href={location} target="_blank" rel="noopener noreferrer nofollow">
      {title}
    </a>
  );
}
