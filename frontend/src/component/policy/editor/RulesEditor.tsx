import { useState } from 'preact/hooks';
import { API } from '../../../constant/api.ts';
import { controlSummary, type PolicySection, type PolicyText } from '../../../model/api.gen.ts';
import { text } from '../../../text/text.ts';
import { sectionsOf, statementsOf } from '../../../util/policy-text.ts';
import { addRules, addSection, changeRule, changeSection, freeNumber, linesOf, moveRule, moveSection, prefixOf, removeRule, removeSection, rulePlace, sectionPlace, spotOf, whyPlace, type RuleSpot } from '../../../util/policy-editor.ts';
import { array } from '../../../util/schema.ts';
import { useResource } from '../../../util/useResource.ts';
import { StepButtons } from '../../common/StepButtons.tsx';
import { RuleEditor } from './RuleEditor.tsx';
import { Sentence, type SentenceKey } from './Sentence.tsx';
import type { Places } from './usePlaces.ts';

const CONTROLS = array(controlSummary);

type RulesEditorProps = {
  readonly value: PolicyText;
  /** The first number that no version has used. */
  readonly next: number;
  readonly places: Places;
  onChange(change: (value: PolicyText) => PolicyText, group?: string): void;
};

/** Sections with their numbered rules. A new rule starts with Enter, and an empty one goes with Backspace. */
export function RulesEditor({ value, next, places, onChange }: RulesEditorProps) {
  const words = text.policyEditor;
  const controls = useResource(API.controls, CONTROLS).data ?? [];
  // Also the numbers of new rules that somebody has removed a minute ago. The server knows all the others.
  const [used, setUsed] = useState(next);
  const all = sectionsOf(value.body);

  function insert(spot: RuleSpot, texts: readonly string[]) {
    const first = freeNumber(value, used);
    const rules = texts.map((item, index) => ({ id: `${prefixOf(value)}-${first + index}`, text: item }));

    setUsed(first + rules.length);
    onChange((current) => addRules(current, spot, rules));
    places.go({ place: rulePlace(rules.at(-1)!.id) });
  }

  function remove(id: string) {
    const ids = statementsOf(value.body).map((rule) => rule.id);
    const before = ids[ids.indexOf(id) - 1];
    const spot = spotOf(value, id);

    onChange((current) => removeRule(current, id));
    places.go({ place: before ? rulePlace(before) : sectionPlace(spot?.section ?? 0) });
  }

  function move(id: string, step: 1 | -1) {
    onChange((current) => moveRule(current, id, step));
    places.go({ place: rulePlace(id) });
  }

  function addPart(index: number) {
    onChange((current) => addSection(current, index));
    places.go({ place: sectionPlace(index) });
  }

  return (
    <>
      {all.map((section, index) => (
        <section key={index} class="section">
          <SectionHead
            section={section}
            index={index}
            last={all.length - 1}
            places={places}
            onChange={onChange}
            onMove={(step) => {
              onChange((current) => moveSection(current, index, step));
              places.go({ place: sectionPlace(index + step) });
            }}
            onRemove={() => {
              onChange((current) => removeSection(current, index));
              places.go({ place: index > 0 ? sectionPlace(index - 1) : 'title' });
            }}
            onFirstRule={() => (section.statements[0] ? places.go({ place: rulePlace(section.statements[0].id) }) : insert({ section: index, position: 0 }, ['']))}
          />
          {section.statements.map((rule, position) => (
            <RuleEditor
              key={rule.id}
              rule={rule}
              controls={controls}
              places={places}
              onChange={(change, group) => onChange((current) => changeRule(current, rule.id, change), group)}
              onNext={() => insert({ section: index, position: position + 1 }, [''])}
              onPasteLines={(pasted) => {
                const [first = '', ...rest] = linesOf(pasted);

                onChange((current) => changeRule(current, rule.id, { text: `${rule.text}${first}` }));
                insert({ section: index, position: position + 1 }, rest);
              }}
              onMove={(step) => move(rule.id, step)}
              onRemove={() => remove(rule.id)}
            />
          ))}
          <div class="editor-add">
            <button type="button" class="link quiet" onClick={() => insert({ section: index, position: section.statements.length }, [''])}>
              {words.addRule}
            </button>
            <button type="button" class="link quiet" onClick={() => addPart(index + 1)}>
              {words.addSection}
            </button>
          </div>
        </section>
      ))}
      {all.length === 0 && (
        <button type="button" class="button" onClick={() => addPart(0)}>
          {words.addSection}
        </button>
      )}
    </>
  );
}

type SectionHeadProps = Pick<RulesEditorProps, 'places' | 'onChange'> & { readonly section: PolicySection; readonly index: number; readonly last: number; onMove(step: 1 | -1): void; onRemove(): void; onFirstRule(): void };

function SectionHead({ section: { title, why }, index, last, places, onChange, onMove, onRemove, onFirstRule }: SectionHeadProps) {
  const words = text.policyEditor;
  const name = title || words.sectionName;
  const press = (event: SentenceKey, then: () => void) => {
    if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      then();
    }

    if (event.key === 'Backspace' && title === '' && event.currentTarget.dataset['place'] === sectionPlace(index)) {
      event.preventDefault();
      onRemove();
    }

    stepOut(event, places);
  };

  return (
    <div class="section-editor">
      <h2>
        <Sentence place={sectionPlace(index)} label={words.sectionLabel(index + 1)} placeholder={words.sectionName} value={title} onChange={(next) => onChange((current) => changeSection(current, index, { title: next }), sectionPlace(index))} onKey={(event) => press(event, onFirstRule)} />
      </h2>
      <StepButtons name={name} first={index === 0} last={index === last} onMove={onMove} onRemove={onRemove} />
      <Sentence place={whyPlace(index)} class="lead" label={`${name}: ${words.why}`} placeholder={words.why} value={why ?? ''} onChange={(next) => onChange((current) => changeSection(current, index, { why: next || null }), whyPlace(index))} onKey={(event) => press(event, onFirstRule)} />
    </div>
  );
}

/** At the edge of a sentence the arrow keys go to the neighboring one. */
export function stepOut(event: SentenceKey, places: Places) {
  const { selectionStart, selectionEnd, value } = event.currentTarget;

  if (selectionStart !== selectionEnd || event.altKey) return;

  if (event.key === 'ArrowUp' && selectionStart === 0) {
    event.preventDefault();
    places.step(event.currentTarget, -1);
  }

  if (event.key === 'ArrowDown' && selectionStart === value.length) {
    event.preventDefault();
    places.step(event.currentTarget, 1);
  }
}
