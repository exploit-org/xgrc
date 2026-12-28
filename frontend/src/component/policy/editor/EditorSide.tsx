import { useState } from 'preact/hooks';
import type { PolicyText } from '../../../model/api.gen.ts';
import { questionFor } from '../../../text/questions.ts';
import { text } from '../../../text/text.ts';
import type { EditorValue, EmptyPlace } from '../../../util/policy-editor.ts';
import { Icon } from '../../common/Icon.tsx';
import { FormFailure } from '../../form/Form.tsx';
import { DayField, SelectField } from '../../form/Fields.tsx';
import { PersonField } from '../../form/PersonField.tsx';
import type { Draft } from './useDraft.ts';

const AUDIENCES = ['EVERYBODY', 'ENGINEERS', 'OWNERS'] as const;

type EditorSideProps = {
  readonly draft: Draft;
  readonly places: readonly EmptyPlace[];
  readonly problems: Partial<Record<'owner' | 'effectiveFrom' | 'reviewBy', string>>;
  /** Goes a step back or forward, and the cursor goes with it. */
  onTravel(step: () => EditorValue): void;
  onGo(place: EmptyPlace): void;
  /** Puts one answer into every place with this name. */
  onFill(name: string, answer: string): void;
};

/** What belongs to the policy and is no part of its text. */
export function EditorSide({ draft, places, problems, onTravel, onGo, onFill }: EditorSideProps) {
  const words = text.policyForm;
  const { value, set } = draft;
  const change = (part: Partial<EditorValue>, group?: string) => set((current) => ({ ...current, ...part }), group);
  const changeText = (part: Partial<PolicyText>) => set((current) => ({ ...current, text: { ...current.text, ...part } }));

  return (
    <aside class="editor-side">
      <SaveLine draft={draft} onTravel={onTravel} />
      {places.length > 0 && <EmptyPlaces places={places} onGo={onGo} onFill={onFill} />}
      <SelectField label={words.audience} value={value.text.audience} options={AUDIENCES.map((audience) => [audience, words.audiences[audience]])} onChange={(next) => changeText({ audience: AUDIENCES.find((audience) => audience === next)! })} />
      <PersonField label={text.common.owner} value={value.owner} problem={problems.owner} onChange={(owner) => change({ owner }, 'owner')} />
      <DayField label={words.effectiveFrom} value={value.effectiveFrom} problem={problems.effectiveFrom} onChange={(effectiveFrom) => change({ effectiveFrom }, 'effectiveFrom')} />
      <DayField label={words.reviewBy} value={value.reviewBy} problem={problems.reviewBy} onChange={(reviewBy) => change({ reviewBy }, 'reviewBy')} />
    </aside>
  );
}

function SaveLine({ draft: { state, failure, mayUndo, mayRedo, undo, redo, flush }, onTravel }: Pick<EditorSideProps, 'draft' | 'onTravel'>) {
  const words = text.policyEditor;

  return (
    <div class="save-line">
      <span class={state === 'failed' ? 'problem' : 'dim'} role="status">
        {words.states[state]}
      </span>
      <button type="button" class="icon-button" title={words.undo} aria-label={words.undo} disabled={!mayUndo} onClick={() => onTravel(undo)}>
        <Icon name="undo" />
      </button>
      <button type="button" class="icon-button" title={words.redo} aria-label={words.redo} disabled={!mayRedo} onClick={() => onTravel(redo)}>
        <Icon name="redo" />
      </button>
      {state === 'failed' && failure && (
        <div>
          <FormFailure failure={failure} />
          <button type="button" class="link" onClick={() => void flush()}>
            {text.common.again}
          </button>
        </div>
      )}
    </div>
  );
}

type EmptyPlacesProps = Pick<EditorSideProps, 'places' | 'onGo' | 'onFill'>;

/** One answer fills all places with the same name. The number leads to the next place in the text. */
function EmptyPlaces({ places, onGo, onFill }: EmptyPlacesProps) {
  const words = text.policyEditor;
  const [position, setPosition] = useState(0);
  const names = [...new Set(places.map(({ name }) => name))];

  function goToNext() {
    onGo(places[position % places.length]!);
    setPosition(position + 1);
  }

  return (
    <section class="empty-places" aria-label={text.policies.blanks(places.length)}>
      <button type="button" class="link open-question" onClick={goToNext}>
        {text.policies.blanks(places.length)}
      </button>
      {names.map((name) => (
        <Answer key={name} name={name} count={places.filter((place) => place.name === name).length} onFill={onFill} />
      ))}
      <span class="visually-hidden">{words.next}</span>
    </section>
  );
}

function Answer({ name, count, onFill }: { readonly name: string; readonly count: number; onFill(name: string, answer: string): void }) {
  const { ask, usual } = questionFor(name);
  const [answer, setAnswer] = useState('');
  const isReady = answer.trim() !== '';

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();

        if (isReady) onFill(name, answer.trim());
      }}
    >
      <label>
        <span>
          {ask} {count > 1 && <span class="dim">×{count}</span>}
        </span>
        <input type="text" autoComplete="off" placeholder={usual} value={answer} onInput={(event) => setAnswer(event.currentTarget.value)} />
      </label>
      {isReady && (
        <button type="submit" class="button small">
          {text.policyEditor.fill}
        </button>
      )}
    </form>
  );
}

