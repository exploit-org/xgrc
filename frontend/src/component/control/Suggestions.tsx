import type { ControlDetail, LinkSuggestion } from '../../model/api.gen.ts';
import { takeSuggestions } from '../../service/requirements.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { More } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { Section } from '../common/PageTop.tsx';
import { AreaField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

type Strength = 'needed' | 'helps';
/** What the person marked, by the place of the suggestion. */
type Marks = Readonly<Record<string, Strength>>;

const STRENGTHS: readonly Strength[] = ['needed', 'helps'];
const keyOf = ({ frameworkId, requirementId }: LinkSuggestion) => `${frameworkId}/${requirementId}`;
const isOpen = ({ needed, waiting }: LinkSuggestion) => needed === null && !waiting;

/** Requirements that fit the codes of the control. Nothing is linked before somebody marks it. */
export function Suggestions({ control: { summary, nist, suggestions, requirements } }: { readonly control: ControlDetail }) {
  const words = text.control;
  const lead = useLead();
  const open = suggestions.filter(isOpen);

  if (!lead || (open.length === 0 && !suggestions.some(({ waiting }) => waiting))) return null;

  const codes = nist.map(({ code, title }) => `${code} ${title}`).join(', ');
  const form = <SuggestionForm key={open.map(keyOf).join()} controlId={summary.id} suggestions={suggestions} codes={words.sameTopics(codes)} />;

  // Without any requirement, this is what is left to do. Otherwise it only adds to what is there.
  if (requirements.length === 0)
    return (
      <Section title={words.suggested} count={open.length || undefined}>
        {form}
      </Section>
    );

  return <More title={`${words.suggested} ${open.length || ''}`}>{form}</More>;
}

type FormProps = { readonly controlId: string; readonly suggestions: readonly LinkSuggestion[]; readonly codes: string };

function SuggestionForm({ controlId, suggestions, codes }: FormProps) {
  const words = text.control;
  const chosen = (marks: Marks) => suggestions.filter((item) => marks[keyOf(item)]);
  const save = (marks: Marks, reason: string) => takeSuggestions(controlId, { links: chosen(marks).map((item) => ({ frameworkId: item.frameworkId, requirementId: item.requirementId, needed: marks[keyOf(item)] === 'needed' })), reason });
  const groups = [...Map.groupBy(suggestions, ({ frameworkName }) => frameworkName)];

  return (
    <InlineForm
      initial={{ marks: {} as Marks, reason: '' }}
      action={words.linkSuggested}
      check={({ marks, reason }) => (chosen(marks).length === 0 ? words.chooseSuggested : reason.trim() === '' ? text.problem.required : undefined)}
      onSave={({ marks, reason }) => save(marks, reason.trim())}
    >
      {({ marks, reason }, set, problem) => (
        <>
          {groups.map(([name, own]) => (
            <div key={name} class="link-suggestions">
              <h3>{name}</h3>
              <ul class="plain">
                {own.map((item) => (
                  <SuggestionRow key={keyOf(item)} item={item} mark={marks[keyOf(item)]} onMark={(mark) => set({ marks: withMark(marks, keyOf(item), mark), reason })} />
                ))}
              </ul>
            </div>
          ))}
          {chosen(marks).length > 0 && <AreaField label={text.common.why} value={reason} problem={problem} onChange={(next) => set({ marks, reason: next })} />}
          {chosen(marks).length === 0 && problem && (
            <p class="problem" role="alert">
              {problem}
            </p>
          )}
          <More title={words.whySuggested}>
            <p class="hint">{codes}</p>
          </More>
        </>
      )}
    </InlineForm>
  );
}

function withMark(marks: Marks, key: string, mark: Strength | undefined): Marks {
  const { [key]: _old, ...rest } = marks;

  return mark ? { ...rest, [key]: mark } : rest;
}

type RowProps = { readonly item: LinkSuggestion; readonly mark: Strength | undefined; onMark(mark: Strength | undefined): void };

/** A second click on the same button takes the mark away. */
function SuggestionRow({ item, mark, onMark }: RowProps) {
  const words = text.requirement;
  const { frameworkId, requirementId, summary, needed, waiting } = item;

  return (
    <li>
      <span>
        <Link to={pathOf('requirements', { id: frameworkId, part: requirementId })}>{requirementId}</Link> {summary}
      </span>
      {isOpen(item) ? (
        <span class="strengths">
          {STRENGTHS.map((strength) => (
            <button key={strength} type="button" class="button small" aria-pressed={mark === strength} onClick={() => onMark(mark === strength ? undefined : strength)}>
              {words[strength]}
              <span class="visually-hidden"> {requirementId}</span>
            </button>
          ))}
        </span>
      ) : (
        <span class="dim">{waiting ? text.control.source.problems.NOT_ADMITTED : words.linked(needed ? words.needed : words.helps)}</span>
      )}
    </li>
  );
}
