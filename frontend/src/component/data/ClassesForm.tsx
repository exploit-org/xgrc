import { useState } from 'preact/hooks';
import type { Method } from '../../model/api.gen.ts';
import { changeMethod } from '../../service/method.ts';
import { text } from '../../text/text.ts';
import { addClass, changeClass, FEWEST_CLASSES, MOST_CLASSES, moveClass, removeClass, weakenedClasses, type Classes, type ClassDraft } from '../../util/data-class.ts';
import { useLevelName } from '../common/Names.tsx';
import { StepButtons } from '../common/StepButtons.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

const IMPORTANCE = ['BASIC', 'IMPORTANT', 'CRITICAL'] as const;

/** The classes as a short list. Everything refers to them, so a new name appears everywhere at once. */
export function ClassesForm({ method, onClose }: { readonly method: Method; onClose(): void }) {
  const words = text.assets.data;
  const [removing, setRemoving] = useState<number | null>(null);
  const initial: Classes = { classes: method.classes.map(({ id, name, importance }) => ({ id, name, importance })), replacedClasses: [] };
  const names = ({ classes }: Classes) => classes.map(({ name }) => name.trim().toLowerCase());
  const problemOf = (value: Classes) => {
    if (names(value).includes('')) return text.problem.required;

    return new Set(names(value)).size < value.classes.length ? text.problem.idTaken : undefined;
  };

  // The first proposal about the method also says who decides about risks. Without one the server explains it.
  const save = (value: Classes, reason: string | null) => changeMethod(method, { ...value, reason });

  return (
    <InlineForm initial={initial} check={problemOf} needsReason={() => true} onSave={save} onClose={onClose}>
      {(value, set, problem) => {
        const change = (next: Classes) => {
          setRemoving(null);
          set(next);
        };
        const remove = (position: number) => {
          const { id } = value.classes[position]!;

          if (countOf(method, value, id) > 0) setRemoving(position);
          else change(removeClass(value, position, null));
        };
        const weakened = weakenedClasses(method.classes, value);

        return (
          <fieldset class="class-list">
            <legend>
              {words.classes} <span class="dim">{words.leastFirst}</span>
            </legend>
            <ol>
              {value.classes.map((item, position) => (
                <li key={item.id ?? `new-${position}`}>
                  <ClassRow
                    item={item}
                    position={position}
                    last={value.classes.length - 1}
                    invalid={problem !== undefined}
                    onChange={(part) => change(changeClass(value, position, part))}
                    onMove={(to) => change(moveClass(value, position, to))}
                    onRemove={value.classes.length > FEWEST_CLASSES ? () => remove(position) : null}
                  />
                  {removing === position && (
                    <MoveKinds count={countOf(method, value, item.id)} others={value.classes.filter(({ id }) => id !== null && id !== item.id)} onMove={(by) => change(removeClass(value, position, by))} />
                  )}
                </li>
              ))}
            </ol>
            {problem && (
              <p class="problem" role="alert">
                {problem}
              </p>
            )}
            {value.classes.length < MOST_CLASSES && (
              <button type="button" class="link" onClick={() => change(addClass(value))}>
                {words.addClass}
              </button>
            )}
            {weakened.map(({ id, name, systems, vendors }) => (
              <p key={id} class="open-question">
                {name}: {words.affects([words.systemCount(systems), words.vendorCount(vendors)]).toLowerCase()}
              </p>
            ))}
          </fieldset>
        );
      }}
    </InlineForm>
  );
}

/** Kinds of data in the class now, with those that another removed class has just given to it. */
function countOf({ classes }: Method, { replacedClasses }: Classes, id: string | null): number {
  return classes.filter((item) => item.id === id || replacedClasses.some((replaced) => replaced.id === item.id && replaced.by === id)).reduce((sum, { kinds }) => sum + kinds, 0);
}

type ClassRowProps = {
  readonly item: ClassDraft;
  readonly position: number;
  readonly last: number;
  readonly invalid: boolean;
  onChange(part: Partial<ClassDraft>): void;
  onMove(to: number): void;
  readonly onRemove: (() => void) | null;
};

function ClassRow({ item: { name, importance }, position, last, invalid, onChange, onMove, onRemove }: ClassRowProps) {
  const words = text.assets.data;
  const levelName = useLevelName();

  return (
    <div class="class-row">
      <input type="text" autoComplete="off" aria-label={words.className(position + 1)} aria-invalid={invalid && name.trim() === ''} value={name} onInput={(event) => onChange({ name: event.currentTarget.value })} />
      <select aria-label={`${text.assets.system.importance} ${name}`} value={importance} onChange={(event) => onChange({ importance: IMPORTANCE.find((level) => level === event.currentTarget.value)! })}>
        {IMPORTANCE.map((level) => (
          <option key={level} value={level}>
            {levelName(level)}
          </option>
        ))}
      </select>
      <StepButtons name={name} first={position === 0} last={position === last} onMove={(step) => onMove(position + step)} onRemove={onRemove} />
    </div>
  );
}

function MoveKinds({ count, others, onMove }: { readonly count: number; readonly others: readonly ClassDraft[]; onMove(by: string): void }) {
  const words = text.assets.data;

  return (
    <div class="move-kinds" role="group">
      <span>{words.moveTo(words.kindCount(count))}</span>
      {others.map(({ id, name }) => (
        <button key={id} type="button" class="button small" onClick={() => onMove(id!)}>
          {name}
        </button>
      ))}
    </div>
  );
}
