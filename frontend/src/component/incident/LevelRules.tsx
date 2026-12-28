import { useState } from 'preact/hooks';
import type { IncidentRules, IncidentRulesChange } from '../../model/api.gen.ts';
import { changeRules } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { Box } from '../common/PageTop.tsx';
import { StepButtons } from '../common/StepButtons.tsx';
import { AreaField, TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

const FEWEST = 2;
const MOST = 5;

type LevelsProps = { readonly rules: IncidentRules; readonly mayChange: boolean };
type Level = IncidentRulesChange['severities'][number];

/** From the worst to the mildest, each with the words that tell somebody at night which one it is. */
export function LevelRules({ rules, mayChange }: LevelsProps) {
  const words = text.rules;
  const [open, setOpen] = useState(false);

  if (open)
    return (
      <Box>
        <LevelsForm rules={rules} onClose={() => setOpen(false)} />
      </Box>
    );

  return (
    <>
      <dl class="levels">
        {rules.severities.map(({ id, name, description, confirmClosing }) => (
          <div key={id}>
            <dt>{name}</dt>
            <dd>
              {description}
              {confirmClosing && <span class="dim"> {words.second}.</span>}
            </dd>
          </div>
        ))}
      </dl>
      {mayChange && (
        <button type="button" class="button after-lines" onClick={() => setOpen(true)}>
          {text.common.change}
          <span class="visually-hidden"> {words.levels}</span>
        </button>
      )}
    </>
  );
}

function LevelsForm({ rules, onClose }: { readonly rules: IncidentRules; onClose(): void }) {
  const words = text.rules;
  const initial: readonly Level[] = rules.severities.map(({ incidents: _used, ...level }) => level);
  const used = (id: string | null) => rules.severities.find((level) => level.id === id)?.incidents ?? 0;
  const check = (levels: readonly Level[]) => (levels.some(({ name, description }) => name.trim() === '' || description.trim() === '') ? text.problem.required : undefined);

  return (
    <InlineForm initial={initial} check={check} onSave={(severities, reason) => changeRules(rules, { severities, reason })} onClose={onClose}>
      {(levels, set, problem) => {
        const change = (position: number, part: Partial<Level>) => set(levels.map((level, index) => (index === position ? { ...level, ...part } : level)));

        return (
          <>
            {levels.map((level, position) => (
              <fieldset key={level.id ?? `new-${position}`} class="level-row">
                <legend class="visually-hidden">{`${words.level} ${position + 1}`}</legend>
                <TextField label={words.level} value={level.name} problem={level.name.trim() === '' ? problem : undefined} onChange={(name) => change(position, { name })} />
                <StepButtons
                  name={level.name}
                  first={position === 0}
                  last={position === levels.length - 1}
                  onMove={(step) => set(moved(levels, position, step))}
                  onRemove={levels.length > FEWEST && used(level.id) === 0 ? () => set(levels.filter((_, index) => index !== position)) : null}
                />
                <AreaField label={words.description} value={level.description} problem={level.description.trim() === '' ? problem : undefined} onChange={(description) => change(position, { description })} />
                <label class="check">
                  <input type="checkbox" checked={level.confirmClosing} onChange={() => change(position, { confirmClosing: !level.confirmClosing })} />
                  <span>{words.second}</span>
                </label>
              </fieldset>
            ))}
            {levels.length < MOST && (
              <button type="button" class="link" onClick={() => set([...levels, { id: null, name: '', description: '', confirmClosing: false }])}>
                {words.addLevel}
              </button>
            )}
          </>
        );
      }}
    </InlineForm>
  );
}

function moved<T>(items: readonly T[], position: number, step: 1 | -1): readonly T[] {
  const next = [...items];
  const [item] = next.splice(position, 1);

  if (item) next.splice(position + step, 0, item);

  return next;
}
