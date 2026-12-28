import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { requirementSummary, scope, type Exclusion, type Framework, type Scope, type ScopeChange, type ScopeQuestion } from '../../model/api.gen.ts';
import { changeScope, toScopeChange } from '../../service/scopes.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { isSame } from '../../util/merge.ts';
import { itemPath } from '../../util/path.ts';
import { array } from '../../util/schema.ts';
import { formatDay } from '../../util/time.ts';
import { useCollected } from '../../util/useCollected.ts';
import { useResource } from '../../util/useResource.ts';
import { SendBar } from '../approval/SendBar.tsx';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { Fact, Facts, More } from '../common/Facts.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { AreaField, DayField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { SystemsInScope } from './SystemsInScope.tsx';

const COUNTED = array(requirementSummary);
type Answers = Omit<ScopeChange, 'revision' | 'reason'>;
type Editor = { readonly scope: Scope; readonly value: Answers; readonly mayChange: boolean; set(part: Partial<Answers>): void };

/** What this framework covers here: systems, categories, exclusions and the period. */
export function FrameworkScope({ framework }: { readonly framework: Framework }) {
  return (
    <>
      <SystemsInScope />
      <Answer state={useResource(itemPath(API.scopes, framework.id), scope)}>{(found) => <Answers key={found.revision} scope={found} />}</Answer>
    </>
  );
}

function answersOf(scope: Scope): Answers {
  const { revision: _revision, ...answers } = toScopeChange(scope);

  return answers;
}

function changeOf(before: Answers, after: Answers): Partial<Answers> {
  return Object.fromEntries(Object.entries(after).filter(([field, value]) => !isSame(value, before[field as keyof Answers])));
}

/** Something newly left out brings its reason. A period or a section has none of its own. */
function isExplained({ exclusions: before }: Scope, { exclusions }: Answers): boolean {
  return exclusions.some(({ reason }) => before.every((earlier) => earlier.reason !== reason));
}

/** All answers about the framework. They go to the second person together. */
function Answers({ scope }: { readonly scope: Scope }) {
  const words = text.scope;
  const lead = useLead();
  const before = answersOf(scope);
  const collected = useCollected<Answers>(before);
  const editor: Editor = { scope, value: collected.value, mayChange: lead && scope.waiting === null, set: collected.set };
  const change = changeOf(before, collected.value);

  return (
    <>
      <WaitingBox waiting={scope.waiting} locked />
      <Facts>
        <Period editor={editor} />
      </Facts>
      <Sections editor={editor} />
      {scope.questions.length > 0 && (
        <Section title={words.questions}>
          {scope.questions.map((question) => (
            <Question key={question.id} question={question} editor={editor} />
          ))}
        </Section>
      )}
      {Object.keys(change).length > 0 && <SendBar asksWhy={!isExplained(scope, collected.value)} onSend={(reason) => changeScope(scope.frameworkId, () => ({ ...change, reason }))} onReset={collected.reset} />}
      {editor.mayChange && <StopUsing id={scope.frameworkId} />}
    </>
  );
}

/** A framework that nobody uses counts nowhere. A second person has to agree. */
function StopUsing({ id }: { readonly id: string }) {
  const words = text.frameworks;

  return (
    <More title={words.stop}>
      <ReasonForm label={text.common.why} action={words.stop} onReason={(reason) => changeScope(id, () => ({ inUse: false, reason }))} />
    </More>
  );
}

/** Optional categories. The number says how much of a category the catalog can check. */
function Sections({ editor: { scope: { frameworkId, sections }, value, mayChange, set } }: { readonly editor: Editor }) {
  const words = text.scope;
  const requirements = useResource(itemPath(API.requirements, frameworkId), COUNTED).data ?? [];
  const optional = sections.filter((section) => section.optional);
  const toggle = (id: string) => set({ sections: value.sections.includes(id) ? value.sections.filter((item) => item !== id) : [...value.sections, id] });

  if (optional.length === 0) return null;

  return (
    <Section title={words.sections}>
      {optional.map(({ id, title, uncovered }) => {
        const size = requirements.filter(({ section }) => section === title).length;

        return (
          <label key={id} class="check">
            <input type="checkbox" checked={value.sections.includes(id)} disabled={!mayChange} onChange={() => toggle(id)} />
            <span>
              {title} {size > 0 && <span class={uncovered * 2 > size ? 'open-question' : 'dim'}>{words.covered(size - uncovered, size)}</span>}
            </span>
          </label>
        );
      })}
    </Section>
  );
}

type QuestionProps = { readonly question: ScopeQuestion; readonly editor: Editor };

/** "No" only suggests what can be left out. The person reads the reason and may change it. */
function Question({ question: { text: title, exclusions }, editor: { value, mayChange, set: change } }: QuestionProps) {
  const words = text.scope;
  const current = value.exclusions;
  const [asking, setAsking] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const ids = exclusions.map(({ requirementId }) => requirementId);
  const out = current.filter(({ requirementId }) => ids.includes(requirementId));
  const answered = out.length > 0;
  const without = (all: readonly Exclusion[]) => all.filter(({ requirementId }) => !ids.includes(requirementId));
  const leaveOut = async (reason: string) => change({ exclusions: [...without(current), ...ids.map((requirementId) => ({ requirementId, reason: reason.trim() }))] });

  function includeAll() {
    setConfirmed(true);
    setAsking(false);

    if (answered) change({ exclusions: without(current) });
  }

  return (
    <div class="question">
      <p>
        <b>{title}</b>
      </p>
      <div class="choice-pair" role="group" aria-label={title}>
        <button type="button" class="button" aria-pressed={confirmed && !answered && !asking} disabled={!mayChange} onClick={includeAll}>
          {text.common.yes}
        </button>
        <button type="button" class="button" aria-pressed={answered || asking} disabled={!mayChange} onClick={() => setAsking(true)}>
          {text.common.no}
        </button>
      </div>
      {answered && !asking && <p class="hint">{words.includes(out.length)}</p>}
      {asking && (
        <Box>
          <InlineForm initial={out[0]?.reason ?? exclusions[0]?.reason ?? ''} action={words.leaveOut} check={(reason) => (reason.trim() === '' ? text.problem.required : undefined)} onSave={leaveOut} onClose={() => setAsking(false)}>
            {(reason, set, problem) => <AreaField label={words.toLeaveOut(ids.length)} hint={ids.join(', ')} value={reason} problem={problem} onChange={set} />}
          </InlineForm>
        </Box>
      )}
    </div>
  );
}

function Period({ editor: { value: { periodFrom, periodTo }, mayChange, set: change } }: { readonly editor: Editor }) {
  const words = text.scope;
  const format = (day: string) => formatDay(day);

  return (
    <Fact
      name={words.period}
      edit={
        mayChange &&
        ((close) => (
          <InlineForm
            initial={{ from: periodFrom ?? '', to: periodTo ?? '' }}
            check={({ from, to }) => (from && to && to <= from ? text.problem.afterStart : undefined)}
            onSave={async ({ from, to }) => change({ periodFrom: from || null, periodTo: to || null })}
            onClose={close}
          >
            {(value, set, problem) => (
              <div class="field-grid">
                <DayField label={words.from} value={value.from} onChange={(from) => set({ ...value, from })} />
                <DayField label={words.to} value={value.to} problem={problem} onChange={(to) => set({ ...value, to })} />
              </div>
            )}
          </InlineForm>
        ))
      }
    >
      {periodFrom && periodTo ? `${format(periodFrom)} – ${format(periodTo)}` : <span class="dim">{text.common.notSaid}</span>}
    </Fact>
  );
}
