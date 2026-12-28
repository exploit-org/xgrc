import { text } from '../../text/text.ts';
import { changedFields, overlaps } from '../../util/merge.ts';
import type { FormConflict, FormState } from '../../util/useForm.ts';

/** The name of each field, and how to show its value. A field without a name is not shown. */
export type FieldNames<T> = { readonly [K in keyof T]?: readonly [string, (value: T[K]) => string] };

type ConflictProps<T extends object> = { readonly form: FormState<T>; readonly conflict: FormConflict<T>; readonly names: FieldNames<T> };

/** Another person was faster. The person sees what changed and decides. */
export function Conflict<T extends object>({ form, conflict: { base, theirs }, names }: ConflictProps<T>) {
  const changes = changedFields(base, theirs.value).flatMap(({ field, before, after }) => {
    const name = names[field];

    return name ? [{ field: String(field), name: name[0], before: name[1](before as never), after: name[1](after as never) }] : [];
  });

  return (
    <section class="conflict" role="alert">
      <b>{text.conflict.title(theirs.by)}</b>
      <ul>
        {changes.map(({ field, name, before, after }) => (
          <li key={field}>
            <span class="dim">{name}</span> <del>{before}</del> <ins>{after}</ins>
          </li>
        ))}
      </ul>
      {!overlaps(base, form.value, theirs.value) && <p class="hint">{text.conflict.nothing}</p>}
      <div class="buttons">
        <button type="button" class="button button-main" disabled={form.busy} onClick={form.keepMine}>
          {text.conflict.keepMine}
        </button>
        <button type="button" class="button" disabled={form.busy} onClick={form.takeTheirs}>
          {text.conflict.takeTheirs}
        </button>
      </div>
    </section>
  );
}
