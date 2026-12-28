import type { PolicyVersion } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { sectionsOf } from '../../util/policy-text.ts';
import { formatDay } from '../../util/time.ts';
import { Markdown } from '../common/Markdown.tsx';
import { RuleText } from '../common/RuleText.tsx';

/** The approved version for paper and PDF. The screen does not show it. */
export function PolicyPaper({ version: { text: content, version, owner, effectiveFrom, approver, approvedAt, hash } }: { readonly version: PolicyVersion }) {
  const words = text.policies;
  const { title, purpose, scope, body } = content;

  return (
    <article class="paper" aria-hidden="true">
      <h1>{title}</h1>
      <p>{words.versionOf(version, formatDay(effectiveFrom))}</p>
      {purpose && (
        <>
          <h2>{words.purpose}</h2>
          <p>
            <RuleText source={purpose} />
          </p>
        </>
      )}
      {scope && (
        <>
          <h2>{words.scope}</h2>
          <p>
            <RuleText source={scope} />
          </p>
        </>
      )}
      {sectionsOf(body).map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          {section.statements.map((statement) => (
            <p key={statement.id}>
              <b>{statement.id}</b> <RuleText source={statement.text} />
            </p>
          ))}
        </section>
      ))}
      {body.format === 'DOCUMENT' && <Markdown source={body.markdown} />}
      {body.format === 'FILE' && <p>{body.name}</p>}
      <footer>
        <p>
          {text.common.owner}: {owner.name}. {words.approvedBy(approver.name, formatDay(approvedAt))}
        </p>
        <p>{hash}</p>
      </footer>
    </article>
  );
}
