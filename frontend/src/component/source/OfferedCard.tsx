import { API } from '../../constant/api.ts';
import { applicationRules, type ApplicationRules, type OfferedRules, type RulesChange, type RulesInstruction } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { waitsFor } from '../../util/confirmers.ts';
import { itemPath } from '../../util/path.ts';
import { fieldsOf, nameOfField, valueOfField } from '../../util/rules.ts';
import { useAction } from '../../util/useAction.ts';
import { Ago } from '../common/Names.tsx';
import { Mark } from '../common/Square.tsx';
import { FormFailure } from '../form/Form.tsx';

type OfferedCardProps = { readonly version: OfferedRules; readonly rules: ApplicationRules; readonly strangers: readonly string[] };

/** One version of the rules: what gets weaker, everything else, what people could paste, and the answer. */
export function OfferedCard({ version, rules, strangers }: OfferedCardProps) {
  const words = text.applications;
  const { sources, receivedAt, changes, instructions, digest } = version;
  const unknown = sources.filter((source) => strangers.includes(source));
  const weaker = changes.filter((change) => change.weaker);
  const others = changes.filter((change) => !change.weaker);

  return (
    <article class="proposal rules" data-rules={digest}>
      <header>
        <span>
          {words.from(sources)}, <Ago value={receivedAt} />
        </span>
      </header>
      <p class="weight" data-weaker={weaker.length > 0 || undefined}>
        {rules.unusable !== null ? words.cannotCompare : !rules.inUse ? words.first : weaker.length > 0 ? words.weaker(weaker.length) : words.notWeaker}
      </p>
      {unknown.length > 0 && (
        <p class="care">
          <Mark color="wait" /> {words.fromStranger(unknown)}
        </p>
      )}
      {rules.inUse && changes.length === 0 && instructions.length === 0 && <p>{words.onlyComments}</p>}
      <Changes changes={weaker} />
      <Changes changes={others} />
      {instructions.length > 0 && (
        <section class="rules-instructions">
          <h3>{words.instructions}</h3>
          <p class="hint">{words.instructionsHint}</p>
          {instructions.map((instruction) => (
            <Instruction key={`${instruction.repairs}/${instruction.id}/${instruction.name}`} instruction={instruction} />
          ))}
        </section>
      )}
      <Decision version={version} rules={rules} />
    </article>
  );
}

function Changes({ changes }: { readonly changes: readonly RulesChange[] }) {
  const words = text.applications;

  return (
    <>
      {changes.map((change) => (
        <section key={`${change.part}/${change.id}`} class="rules-change" data-weaker={change.weaker || undefined}>
          <h3>
            <span class="dim">{words.kinds[change.change](words.parts[change.part])}:</span> {change.title}
          </h3>
          <dl>
            {fieldsOf(change).map(({ field, before, after, weaker }) => (
              <div key={field} data-weaker={weaker || undefined}>
                <dt>{nameOfField(field)}</dt>
                <dd>
                  {change.change === 'CHANGED' && field !== 'EXAMPLES' ? (
                    <>
                      <del>{valueOfField(field, before)}</del> <span aria-hidden="true">→</span> <ins>{valueOfField(field, after)}</ins>
                    </>
                  ) : (
                    valueOfField(field, after ?? before)
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  );
}

/** Shown whole and as it is, also its comments. Nobody can copy it here, because this is the place to read it. */
function Instruction({ instruction: { change, title, repairs, name, language, when, places, before, text: content } }: { readonly instruction: RulesInstruction }) {
  const words = text.applications;

  return (
    <div class="rules-instruction" data-change={change}>
      <p>
        <b>
          {words.kinds[change](language ? words.command : words.steps)} {repairs ? words.repairs : words.looks}:
        </b>{' '}
        {title} <span class="dim">({name})</span>
      </p>
      {when.length > 0 && <p class="hint">{words.onlyFor(when)}</p>}
      {change === 'CHANGED' && before !== content && (
        <pre class="before">
          <code>{before}</code>
        </pre>
      )}
      <pre class={change === 'REMOVED' ? 'before' : undefined}>
        <code>{content ?? before}</code>
      </pre>
      {places.length > 0 && <p class="hint">{words.places(places)}</p>}
    </div>
  );
}

/** The digest is in the address, so nobody agrees to a file that they did not see. */
function Decision({ version: { digest, state }, rules: { kind, revision, mayDecide, approvers, missingRole, onServer } }: Omit<OfferedCardProps, 'strangers'>) {
  const words = text.applications;
  const action = useAction();
  const answer = (agreed: boolean) =>
    void action.run(async () => {
      await recordAtOnce('POST', `${itemPath(API.applications, kind, 'rules')}/${digest}`, applicationRules, { revision, agreed });
      say(agreed ? words.nowInUse : text.approvals.refused);
    });

  if (onServer) return null;
  if (!mayDecide) return state === 'WAITING' ? <p class="dim">{waitsFor(approvers, missingRole)}</p> : null;

  return (
    <>
      <div class="buttons">
        <button type="button" class={state === 'WAITING' ? 'button button-main' : 'button'} disabled={action.busy} onClick={() => answer(true)}>
          {state === 'WAITING' ? text.approvals.confirm : words.useThis}
        </button>
        {state === 'WAITING' && (
          <button type="button" class="button" disabled={action.busy} onClick={() => answer(false)}>
            {text.approvals.refuse}
          </button>
        )}
      </div>
      <FormFailure failure={action.failure} />
    </>
  );
}
