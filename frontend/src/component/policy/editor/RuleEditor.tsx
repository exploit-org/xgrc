import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ControlSummary, HowTo, PolicyStatement } from '../../../model/api.gen.ts';
import { text } from '../../../text/text.ts';
import { toDay } from '../../../util/calendar.ts';
import { rulePlace } from '../../../util/policy-editor.ts';
import { COLOR_OF } from '../../../util/square.ts';
import { Icon } from '../../common/Icon.tsx';
import { Mark } from '../../common/Square.tsx';
import { StepButtons } from '../../common/StepButtons.tsx';
import { TextField } from '../../form/Fields.tsx';
import { Picker } from '../../form/Picker.tsx';
import { stepOut } from './RulesEditor.tsx';
import { Sentence, type SentenceKey } from './Sentence.tsx';
import type { Places } from './usePlaces.ts';

type RuleEditorProps = {
  readonly rule: PolicyStatement;
  readonly controls: readonly ControlSummary[];
  readonly places: Places;
  onChange(change: Partial<PolicyStatement>, group?: string): void;
  onNext(): void;
  onPasteLines(pasted: string): void;
  onMove(step: 1 | -1): void;
  onRemove(): void;
};

/** One rule with its number, what proves it, and how to follow it. */
export function RuleEditor({ rule, controls, places, onChange, onNext, onPasteLines, onMove, onRemove }: RuleEditorProps) {
  const words = text.policyEditor;
  const { id, text: sentence, howTo } = rule;
  const [linking, setLinking] = useState(false);

  function press(event: SentenceKey) {
    const step = ({ ArrowDown: 1, ArrowUp: -1 } as const)[event.key as 'ArrowDown' | 'ArrowUp'];

    if (step && event.altKey) {
      event.preventDefault();

      return onMove(step);
    }

    if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();

      return onNext();
    }

    if (event.key === 'Backspace' && sentence === '') {
      event.preventDefault();

      return onRemove();
    }

    stepOut(event, places);
  }

  return (
    <div class="rule rule-editor">
      <span class="rule-id">{id}</span>
      <div>
        <Sentence
          place={rulePlace(id)}
          class="rule-text"
          label={text.policyForm.rule(id)}
          placeholder={words.ruleHint}
          value={sentence}
          onChange={(next) => onChange({ text: next }, rulePlace(id))}
          onKey={press}
          onPaste={(event) => {
            const pasted = event.clipboardData?.getData('text/plain') ?? '';

            if (!pasted.trim().includes('\n')) return;

            event.preventDefault();
            onPasteLines(pasted);
          }}
        />
        <div class="rule-links">
          {rule.controls.length === 0 && <span class="dim">{text.policies.nobodyChecks}</span>}
          <LinkedControls rule={rule} controls={controls} onChange={onChange} />
          {!linking && (
            <button type="button" class="link quiet when-active" onClick={() => setLinking(true)}>
              {words.linkControl}
              <span class="visually-hidden"> {id}</span>
            </button>
          )}
          {!howTo && (
            <button type="button" class="link quiet when-active" onClick={() => onChange({ howTo: { title: '', location: '', version: null, checkedOn: toDay(Date.now()) } })}>
              {text.policies.addHow}
              <span class="visually-hidden"> {id}</span>
            </button>
          )}
        </div>
        {linking && (
          <ControlPicker
            rule={rule}
            controls={controls}
            onChange={onChange}
            onClose={() => {
              setLinking(false);
              places.go({ place: rulePlace(id) });
            }}
          />
        )}
        {howTo && (
          <HowToFields
            howTo={howTo}
            group={`how/${id}`} onChange={onChange} onRemove={() => {
              onChange({ howTo: null });
              places.go({ place: rulePlace(id) });
            }}
          />
        )}
      </div>
      <StepButtons name={id} first={false} last={false} onMove={onMove} onRemove={onRemove} />
    </div>
  );
}

type PartProps = Pick<RuleEditorProps, 'rule' | 'controls' | 'onChange'>;

/** What proves the rule. Without any it is only a promise. */
function LinkedControls({ rule: { controls: linked }, controls, onChange }: PartProps) {
  return (
    <>
      {linked.map((controlId) => {
        const control = controls.find((item) => item.id === controlId);

        return (
          <span key={controlId} class="linked-control">
            {control && <Mark color={COLOR_OF[control.status]} title={text.status[control.status]} />} {control?.title ?? controlId}
            <button type="button" class="when-active" aria-label={`${text.common.remove} ${control?.title ?? controlId}`} onClick={() => onChange({ controls: linked.filter((item) => item !== controlId) })}>
              <Icon name="close" />
            </button>
          </span>
        );
      })}
    </>
  );
}

function ControlPicker({ rule: { controls: linked }, controls, onChange, onClose }: PartProps & { onClose(): void }) {
  const [query, setQuery] = useState('');
  const field = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => field.current?.querySelector('input')?.focus(), []);

  return (
    <div
      ref={field}
      class="rule-picker"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
    >
      <Picker
        label={text.common.control}
        items={controls.filter(({ id }) => !linked.includes(id)).map(({ id, title, area }) => ({ id, name: title, detail: area }))}
        value={query}
        onWrite={setQuery}
        onChoose={({ id }) => {
          onChange({ controls: [...linked, id] });
          onClose();
        }}
      />
      <button type="button" class="link quiet" onClick={onClose}>
        {text.common.cancel}
      </button>
    </div>
  );
}

type HowToFieldsProps = Pick<RuleEditorProps, 'onChange' | 'onRemove'> & { readonly howTo: HowTo; readonly group: string };

function HowToFields({ howTo, group, onChange, onRemove }: HowToFieldsProps) {
  const words = text.policies.howForm;
  const fields = useRef<HTMLDivElement>(null);

  // Somebody has just asked for these fields.
  useLayoutEffect(() => {
    if (howTo.title === '') fields.current?.querySelector('input')?.focus();
  }, []);

  return (
    <div ref={fields} class="how-fields">
      <TextField label={words.title} placeholder={words.titleHint} value={howTo.title} onChange={(title) => onChange({ howTo: { ...howTo, title } }, `${group}/title`)} />
      <TextField label={words.location} placeholder={words.locationHint} value={howTo.location} onChange={(location) => onChange({ howTo: { ...howTo, location } }, `${group}/location`)} />
      <button type="button" class="link quiet" onClick={onRemove}>
        {text.policyForm.removeHow}
      </button>
    </div>
  );
}
