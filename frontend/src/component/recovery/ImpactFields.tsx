import { text } from '../../text/text.ts';
import { backChoices, HARM_AFTER, LOSS, openQuestions, withHarm, type ImpactDraft, type ImpactQuestion } from '../../util/impact.ts';
import { Options } from '../form/Fields.tsx';
import { SpanField } from '../form/SpanField.tsx';

const NOTICERS = ['CUSTOMERS', 'COLLEAGUES', 'NOBODY'] as const;
const REASONS = ['MONEY', 'CONTRACT', 'LAW', 'SAFETY', 'WORK'] as const;

type ImpactFieldsProps = {
  readonly value: ImpactDraft;
  /** Somebody has tried to save, so open questions say that they are open. */
  readonly tried: boolean;
  onChange(value: ImpactDraft): void;
};

/** Questions with buttons, all visible at once, because five clicks are faster than five pages. */
export function ImpactFields({ value, tried, onChange }: ImpactFieldsProps) {
  const words = text.recovery;
  const { noticedBy, mtdMinutes, reason, rtoMinutes, rpoMinutes, rebuildable } = value;
  const open = tried ? openQuestions(value) : [];
  const problemOf = (question: ImpactQuestion) => (open.includes(question) ? text.problem.choose : undefined);
  const set = (part: Partial<ImpactDraft>) => onChange({ ...value, ...part });
  const isLate = rtoMinutes !== null && mtdMinutes !== null && rtoMinutes > mtdMinutes;

  return (
    <div class="fields impact-fields">
      <Options label={words.noticedBy} value={noticedBy} problem={problemOf('noticedBy')} options={NOTICERS.map((id) => [id, words.noticers[id]])} onChange={(next) => set({ noticedBy: next })} />
      <SpanField label={words.mtdAsk} name={words.mtd} value={mtdMinutes} choices={HARM_AFTER} problem={problemOf('mtdMinutes')} onChange={(next) => onChange(withHarm(value, next))} />
      <Options label={words.reason} value={reason} options={REASONS.map((id) => [id, words.reasons[id]])} onChange={(next) => set({ reason: next })} />
      {mtdMinutes !== null && <SpanField key={mtdMinutes} label={words.rtoAsk} name={words.rto} value={rtoMinutes} choices={backChoices(mtdMinutes)} problem={isLate ? words.notLonger : problemOf('rtoMinutes')} onChange={(next) => set({ rtoMinutes: next })} />}
      <div>
        <SpanField key={String(rebuildable)} label={words.rpoAsk} name={words.rpo} value={rebuildable ? null : rpoMinutes} choices={LOSS} problem={problemOf('rpoMinutes')} onChange={(next) => set({ rpoMinutes: next, rebuildable: false })} />
        <label class="check">
          <input type="checkbox" checked={rebuildable} onChange={() => set({ rebuildable: !rebuildable, rpoMinutes: null })} />
          <span>{words.rebuildable}</span>
        </label>
      </div>
    </div>
  );
}
