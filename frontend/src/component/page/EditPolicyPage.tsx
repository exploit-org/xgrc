import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { policyDetail, type PolicyDetail, type PolicyDraftInput, type PolicyText } from '../../model/api.gen.ts';
import { openPage } from '../../service/pages.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { checks } from '../../util/check.ts';
import { itemPath } from '../../util/path.ts';
import { draftOf } from '../../util/policy.ts';
import { changedPlace, emptyPlacesOf, rulePlace, type EditorValue } from '../../util/policy-editor.ts';
import { fillPlaces } from '../../util/policy-places.ts';
import { statementsOf } from '../../util/policy-text.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Link } from '../common/Link.tsx';
import { Box, PageTop } from '../common/PageTop.tsx';
import { DocumentEditor } from '../policy/editor/DocumentEditor.tsx';
import { EditorSide } from '../policy/editor/EditorSide.tsx';
import { ReviewStep } from '../policy/editor/ReviewStep.tsx';
import { RulesEditor, stepOut } from '../policy/editor/RulesEditor.tsx';
import { Sentence, type SentenceKey } from '../policy/editor/Sentence.tsx';
import { useDraft, type Draft } from '../policy/editor/useDraft.ts';
import { usePlaces, type Places } from '../policy/editor/usePlaces.ts';
import { PolicyBodyView } from '../policy/PolicyBodyView.tsx';

/** @param rule where the cursor starts */
export function EditPolicyPage({ id, rule }: { readonly id: string; readonly rule: string }) {
  return (
    <Answer state={useResource(itemPath(API.policies, id), policyDetail)}>
      {(policy) => {
        const draft = draftOf(policy, Date.now());

        if (!draft || policy.draft?.state === 'WAITING_FOR_APPROVAL' || policy.draft?.state === 'APPROVED') return <Locked policy={policy} />;

        return <Editor policy={policy} start={draft} rule={rule} />;
      }}
    </Answer>
  );
}

/** Nobody changes a text while somebody else decides about it. */
function Locked({ policy: { id, draft, versions } }: { readonly policy: PolicyDetail }) {
  const title = draft?.text.title ?? versions[0]?.text.title ?? '';

  return (
    <>
      <PageTop title={title} crumbs={[[text.policies.title, pathOf('policies')]]} here={title} />
      <p>{text.policies.states.waiting}.</p>
      <Link class="button" to={pathOf('policies', { id })}>
        {text.common.open}
      </Link>
    </>
  );
}

type SideProblems = Partial<Record<'owner' | 'effectiveFrom' | 'reviewBy', string>>;

function problemsOf({ owner, effectiveFrom, reviewBy }: EditorValue): SideProblems {
  const today = toDay(Date.now());
  const found = {
    owner: checks(text.problem, today).name(owner?.name ?? ''),
    effectiveFrom: effectiveFrom < today ? text.problem.dateTodayOrLater : undefined,
    reviewBy: checks(text.problem, today).futureDay(reviewBy) ?? (reviewBy <= effectiveFrom ? text.problem.afterStart : undefined)
  };

  return Object.fromEntries(Object.entries(found).filter(([, problem]) => problem !== undefined));
}

type EditorProps = { readonly policy: PolicyDetail; readonly start: PolicyDraftInput; readonly rule: string };

/** The policy as people read it, and every sentence of it can be changed in its place. */
function Editor({ policy, start, rule }: EditorProps) {
  const words = text.policyEditor;
  const first = policy.versions.length === 0;
  const draft = useDraft(policy, { ...start, changeSummary: start.changeSummary || (first ? text.policyForm.firstVersion : '') });
  const places = usePlaces(rule ? { place: rulePlace(rule) } : null);
  const [reviewing, setReviewing] = useState(false);
  const { value } = draft;
  const empty = emptyPlacesOf(value.text);
  const problems = problemsOf(value);
  const problem = empty.length > 0 ? text.policies.blanks(empty.length) : (Object.entries(problems)[0]?.join(': ') ?? null);
  const setText = (change: (current: PolicyText) => PolicyText, group?: string) => draft.set((current) => ({ ...current, text: change(current.text) }), group);

  function travel(step: () => EditorValue) {
    const place = changedPlace(value.text, step().text);

    if (place) places.go({ place });
  }

  /** The browser knows only the letters of one field, and a step back can be a moved section. */
  function press(event: KeyboardEvent) {
    const isCommand = event.metaKey || event.ctrlKey;

    if (isCommand && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      travel(event.shiftKey ? draft.redo : draft.undo);
    }

    if (isCommand && event.key === 'Enter') {
      event.preventDefault();
      setReviewing(true);
    }
  }

  return (
    <div class="policy-editor" ref={places.page} onKeyDown={press}>
      <PageTop
        title={value.text.title || words.untitled}
        name={reviewing ? value.text.title : <TitleField value={value.text.title} places={places} onChange={(title) => setText((current) => ({ ...current, title }), 'title')} />}
        crumbs={[
          [text.policies.title, pathOf('policies')],
          [value.text.title || words.untitled, pathOf('policies', { id: policy.id })]
        ]}
        here={reviewing ? words.review : text.policyForm.editCrumb}
      >
        <button type="button" class="button" onClick={() => openPage('policies', { id: policy.id })}>
          {text.common.close}
        </button>
        {!reviewing && (
          <button type="button" class="button button-main" onClick={() => setReviewing(true)}>
            {words.review}
          </button>
        )}
      </PageTop>
      {draft.conflict && <TheirVersion draft={draft} by={draft.conflict.by} />}
      <div class="editor-columns">
        <div>{reviewing ? <ReviewStep policy={policy} draft={draft} problem={problem} onBack={() => setReviewing(false)} /> : <Text policy={policy} value={value.text} places={places} onChange={setText} />}</div>
        <EditorSide
          draft={draft}
          places={empty}
          problems={problems}
          onTravel={travel}
          onGo={(place) => {
            setReviewing(false);
            places.go(place);
          }}
          onFill={(name, answer) => setText((current) => fillPlaces(current, { [name]: answer }))}
        />
      </div>
    </div>
  );
}

type TextPartProps = { readonly places: Places; onChange(value: string): void };

function TitleField({ value, places, onChange }: TextPartProps & { readonly value: string }) {
  return <Sentence place="title" label={text.policyForm.name} placeholder={text.policyForm.name} value={value} onChange={onChange} onKey={(event) => goOn(event, places)} />;
}

/** Enter goes to the next sentence, because none of these has a second line. */
function goOn(event: SentenceKey, places: Places) {
  if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    places.step(event.currentTarget, 1);
  }

  stepOut(event, places);
}

type TextProps = { readonly policy: PolicyDetail; readonly value: PolicyText; readonly places: Places; onChange(change: (current: PolicyText) => PolicyText, group?: string): void };

function Text({ policy, value, places, onChange }: TextProps) {
  const words = text.policies;
  const { body } = value;

  return (
    <>
      <Sentence place="purpose" class="purpose" label={words.purpose} placeholder={words.purpose} value={value.purpose ?? ''} onChange={(purpose) => onChange((current) => ({ ...current, purpose: purpose || null }), 'purpose')} onKey={(event) => goOn(event, places)} />
      <div class="scope-line dim">
        <span>{words.scope}:</span>
        <Sentence place="scope" label={words.scope} placeholder={text.policyEditor.scopeHint} value={value.scope ?? ''} onChange={(scope) => onChange((current) => ({ ...current, scope: scope || null }), 'scope')} onKey={(event) => goOn(event, places)} />
      </div>
      {body.format === 'RULES' && <RulesEditor value={value} next={policy.nextStatementNumber} places={places} onChange={onChange} />}
      {body.format === 'DOCUMENT' && <DocumentEditor markdown={body.markdown} onChange={(markdown, group) => onChange((current) => ({ ...current, body: { format: 'DOCUMENT', markdown } }), group)} />}
      {body.format === 'FILE' && (
        <>
          <PolicyBodyView text={value} />
          <Link class="button" to={pathOf('new', { id: 'policy', query: `file:${policy.id}` })}>
            {text.policyForm.newFile}
          </Link>
        </>
      )}
      {body.format === 'RULES' && statementsOf(body).length > 0 && <p class="hint editor-keys">{text.policyEditor.keys}</p>}
    </>
  );
}

function TheirVersion({ draft, by }: { readonly draft: Draft; readonly by: string }) {
  const words = text.policyEditor;

  return (
    <Box tone="ask">
      <p>
        <b>{words.changedBy(by)}</b>
      </p>
      <div class="buttons">
        <button type="button" class="button" onClick={draft.keepMine}>
          {words.keepMine}
        </button>
        <button type="button" class="button" onClick={draft.takeTheirs}>
          {words.takeTheirs}
        </button>
      </div>
    </Box>
  );
}
