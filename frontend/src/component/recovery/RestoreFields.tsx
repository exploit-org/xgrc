import type { RestoreTarget } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { FEW } from '../../util/filters.ts';
import { formatDuration } from '../../util/moment.ts';
import { byNeed, type RestoreDraft } from '../../util/restore.ts';
import { formatSpan } from '../../util/span.ts';
import { formatDay } from '../../util/time.ts';
import { MultiPicker } from '../form/MultiPicker.tsx';
import { SpanInput } from '../form/SpanField.tsx';

type RestoreFieldsProps = { readonly targets: readonly RestoreTarget[]; readonly value: readonly RestoreDraft[]; readonly problem?: string; onChange(value: readonly RestoreDraft[]): void };

/** For each restored system: how long it took and what was lost, next to what the company wants. */
export function RestoreFields({ targets, value, problem, onChange }: RestoreFieldsProps) {
  const words = text.restore;
  const isMany = targets.length > FEW;
  const ids = value.map(({ systemId }) => systemId);
  const shown = (isMany ? targets.filter(({ systemId }) => ids.includes(systemId)) : targets).toSorted(byNeed);
  const setIds = (next: readonly string[]) => onChange(next.map((systemId) => value.find((item) => item.systemId === systemId) ?? { systemId, recoveryMinutes: null, lossMinutes: null }));
  const toggle = (id: string) => setIds(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);

  return (
    <fieldset class="restores" aria-describedby={problem ? 'restores-note' : undefined}>
      <legend>{words.title}</legend>
      {isMany && <MultiPicker label={words.add} items={targets.map(({ systemId: id, systemName: name, testedAt }) => ({ id, name, detail: testedAt ? words.tested(formatDay(testedAt)) : words.untested }))} value={ids} onChange={setIds} />}
      <ul>
        {shown.map((target) => {
          const own = value.find(({ systemId }) => systemId === target.systemId);

          return (
            <li key={target.systemId}>
              <label class="check">
                <input type="checkbox" checked={own !== undefined} onChange={() => toggle(target.systemId)} />
                <span>
                  {target.systemName} <span class="dim">{target.testedAt ? words.tested(formatDay(target.testedAt)) : words.untested}</span>
                </span>
              </label>
              {own && <Times target={target} value={own} onChange={(next) => onChange(value.map((item) => (item.systemId === next.systemId ? next : item)))} />}
            </li>
          );
        })}
      </ul>
      {problem && (
        <p id="restores-note" class="problem" role="alert">
          {problem}
        </p>
      )}
    </fieldset>
  );
}

function Times({ target, value, onChange }: { readonly target: RestoreTarget; readonly value: RestoreDraft; onChange(value: RestoreDraft): void }) {
  const words = text.restore;

  return (
    <div class="restore-times">
      <div>
        <span>{words.took}</span>
        <SpanInput label={`${words.took}, ${target.systemName}`} value={value.recoveryMinutes} onChange={(recoveryMinutes) => onChange({ ...value, recoveryMinutes })} />
        <Judgment minutes={value.recoveryMinutes} limit={target.rtoMinutes} />
      </div>
      <div>
        <span>{words.lost}</span>
        <SpanInput label={`${words.lost}, ${target.systemName}`} value={value.lossMinutes} onChange={(lossMinutes) => onChange({ ...value, lossMinutes })} />
        <Judgment minutes={value.lossMinutes} limit={target.rpoMinutes} />
      </div>
    </div>
  );
}

/** Says at once whether it is good enough, before anybody saves it. */
function Judgment({ minutes, limit }: { readonly minutes: number | null; readonly limit: number | null }) {
  const words = text.restore;

  if (limit === null) return null;
  if (minutes === null || minutes <= limit) return <span class="dim">{words.within(formatSpan(limit))}</span>;

  return <span class="problem">{words.over(formatDuration(minutes - limit))}</span>;
}
