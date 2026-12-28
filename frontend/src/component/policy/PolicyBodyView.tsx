import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import type { PolicySection, PolicyText } from '../../model/api.gen.ts';
import { api } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { saveFile } from '../../util/download.ts';
import { itemPath } from '../../util/path.ts';
import { useAction } from '../../util/useAction.ts';
import { useMarkedRule } from '../../util/useMarkedRule.ts';
import { Markdown } from '../common/Markdown.tsx';
import { RuleText } from '../common/RuleText.tsx';
import { FormFailure } from '../form/Form.tsx';

type Statement = PolicySection['statements'][number];
type PolicyBodyViewProps = {
  readonly text: PolicyText;
  /** The rule that a reference leads to. */
  readonly marked?: string;
  /** What stands below each rule, such as how it is proven. */
  below?(statement: Statement): ComponentChildren;
};

export function PolicyBodyView({ text: { body }, marked = '', below }: PolicyBodyViewProps) {
  const words = text.policies;
  const rules = useMarkedRule(marked);

  if (body.format === 'DOCUMENT') return <Markdown source={body.markdown} />;
  if (body.format === 'FILE')
    return (
      <>
        <p class="dim">{words.file}</p>
        <DownloadFile name={body.name} path={itemPath(API.policyFiles, body.documentHash)} />
      </>
    );

  return (
    <div ref={rules}>
      {body.sections.map(({ title, why, statements }) => (
        <section key={title} class="section">
          <h2>{title}</h2>
          {why && <p class="lead">{why}</p>}
          {statements.map((statement) => (
            <article key={statement.id} class="rule" data-marked={statement.id === marked || undefined}>
              <span class="rule-id">{statement.id}</span>
              <div>
                <p class="rule-text">
                  <RuleText source={statement.text} />
                </p>
                {below?.(statement)}
              </div>
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}

/** A file of a person is never opened inside the page. */
export function DownloadFile({ name, path }: { readonly name: string; readonly path: string }) {
  const words = text.policies;
  const action = useAction();

  return (
    <>
      <button type="button" class="button after-lines" disabled={action.busy} onClick={() => void action.run(async () => saveFile(await api.download(path), name))}>
        {words.download} {name}
      </button>
      <FormFailure failure={action.failure} />
    </>
  );
}
