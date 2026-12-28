import { useState } from 'preact/hooks';
import type { ImportanceOverrideInput, ImportanceView } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { useAction } from '../../util/useAction.ts';
import { Fact } from '../common/Facts.tsx';
import { useLevelName } from '../common/Names.tsx';
import { AreaField, Options } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ReasonForm } from '../form/ReasonForm.tsx';

const LEVELS = ['BASIC', 'IMPORTANT', 'CRITICAL'] as const;

type ImportanceFactProps = {
  readonly value: ImportanceView;
  readonly mayChange: boolean;
  /** After what time an outage does serious harm, when somebody has said it. */
  readonly harmAfter?: string;
  /** @param reason for the second person, when a lower importance brings none of its own */
  onChange(override: ImportanceOverrideInput | null, reason: string | null): Promise<unknown>;
};

/** How important something is, why, and a way to disagree and to come back. */
export function ImportanceFact({ value, mayChange, harmAfter, onChange }: ImportanceFactProps) {
  return (
    <Fact name={text.assets.system.importance} edit={mayChange && ((close) => <ImportanceForm value={value} onChange={onChange} onClose={close} />)}>
      <ImportanceText value={value} harmAfter={harmAfter} />
      {mayChange && value.override && !value.outdated && <TakeBack asksWhy={isLower(value.suggested, value.importance)} onChange={onChange} />}
    </Fact>
  );
}

export function ImportanceText({ value: { importance, suggested, cause, subject, override, changedBy, outdated }, harmAfter = '' }: { readonly value: ImportanceView; readonly harmAfter?: string }) {
  const { importance: words } = text.assets;
  const levelName = useLevelName();

  if (override && !outdated)
    return (
      <>
        <b>{levelName(importance)}</b>, {changedBy ? words.changedBy(changedBy, override.reason) : words.changed(override.reason)} {suggested !== 'NOT_RATED' && <span class="dim">{words.advised(levelName(suggested))}</span>}
      </>
    );

  if (importance === 'NOT_RATED') return <span class="open-question">{words.open}</span>;

  const because = words.because[cause];
  const reason = cause === 'DOWNTIME' ? harmAfter : (subject ?? '');

  return (
    <>
      <b>{levelName(importance)}</b>
      {because && `, ${typeof because === 'string' ? because : because(reason)}`}
      {outdated && override && <span class="open-question importance-outdated">{words.outdated(levelName(override.importance), override.reason)}</span>}
    </>
  );
}

/** Unknown is lower than every level, because then nobody has said how important it is. */
function isLower(level: ImportanceView['importance'], than: ImportanceView['importance']): boolean {
  const rankOf = (value: ImportanceView['importance']) => LEVELS.findIndex((item) => item === value);

  return rankOf(level) < rankOf(than);
}

function TakeBack({ asksWhy, onChange }: Pick<ImportanceFactProps, 'onChange'> & { readonly asksWhy: boolean }) {
  const action = useAction();
  const [asking, setAsking] = useState(false);

  if (asking) return <ReasonForm label={text.approvals.why} action={text.common.undo} onReason={(reason) => onChange(null, reason)} onClose={() => setAsking(false)} />;

  return (
    <>
      {' '}
      <button type="button" class="link quiet" disabled={action.busy} onClick={() => (asksWhy ? setAsking(true) : void action.run(async () => void (await onChange(null, null))))}>
        {text.common.undo}
      </button>
      <FormFailure failure={action.failure} />
    </>
  );
}

function ImportanceForm({ value: { importance, suggested, override, outdated }, onChange, onClose }: Pick<ImportanceFactProps, 'value' | 'onChange'> & { onClose(): void }) {
  const words = text.assets.importance;
  const levelName = useLevelName();
  const [initial] = useState({ level: importance === 'NOT_RATED' ? null : importance, reason: outdated ? '' : (override?.reason ?? '') });
  const isOwn = (level: typeof initial.level) => level !== null && level !== suggested;
  // The own level brings its reason. Going back to the suggestion does not.
  const needsReason = ({ level }: typeof initial) => level !== null && !isOwn(level) && isLower(level, importance);

  return (
    <InlineForm
      initial={initial}
      check={({ level, reason }) => (level === null ? text.problem.choose : isOwn(level) && reason.trim() === '' ? text.problem.required : undefined)}
      needsReason={needsReason}
      onSave={({ level, reason }, why) => onChange(isOwn(level) ? { importance: level!, reason: reason.trim() } : null, why)}
      onClose={onClose}
    >
      {({ level, reason }, set, problem) => (
        <>
          <Options label={words.choose} value={level} options={LEVELS.map((item) => [item, levelName(item)])} problem={level === null ? problem : undefined} onChange={(next) => set({ level: next, reason })} />
          {isOwn(level) && <AreaField label={level !== null && isLower(level, suggested) ? words.whyLower : words.whyOther} value={reason} problem={problem} onChange={(next) => set({ level, reason: next })} />}
        </>
      )}
    </InlineForm>
  );
}
