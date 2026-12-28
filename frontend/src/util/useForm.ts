import { useEffect, useMemo, useState } from 'preact/hooks';
import type { RequestFailure } from '../model/failure.ts';
import { isOutdated } from '../service/amend.ts';
import { drafts } from '../service/application.ts';
import { useUser } from '../service/user.ts';
import { isSame, mergeChanges } from './merge.ts';
import { useAction } from './useAction.ts';

export type Problems<T> = Partial<Record<keyof T, string>>;
/** What the server has. A new record has revision 0. */
export type Version<T> = { readonly revision: number; readonly value: T; readonly by: string };
export type FormConflict<T> = { readonly base: T; readonly theirs: Version<T> };

type FormOptions<T> = {
  /** Finds the unfinished form again after a reload or a new sign-in. */
  readonly name: string;
  readonly initial: Version<T>;
  /** Reads the record again when somebody else was faster. */
  readonly reload?: () => Promise<Version<T>>;
  check(value: T): Problems<T>;
  save(value: T, revision: number): Promise<void>;
  onCancel(): void;
};
type Stored<T> = { readonly base: Version<T>; readonly value: T };

export type FormState<T> = {
  readonly value: T;
  readonly problems: Problems<T>;
  readonly restored: boolean;
  readonly busy: boolean;
  readonly failure: RequestFailure | null;
  readonly conflict: FormConflict<T> | null;
  /** A function sees the newest value, when several fields change before the next picture. */
  set(change: Partial<T> | ((current: T) => Partial<T>)): void;
  submit(): void;
  keepMine(): void;
  takeTheirs(): void;
  /** Throws the input away and closes the form. */
  cancel(): void;
};

/** A form that survives an expired session and shows what another person changed. */
export function useForm<T extends object>({ name, initial, reload, check, save, onCancel }: FormOptions<T>): FormState<T> {
  const { subject } = useUser();
  const stored = useMemo(() => drafts.restore<Stored<T>>(name, subject, { base: initial, value: initial.value }), []);
  const [base, setBase] = useState(stored?.base ?? initial);
  const [value, setValue] = useState(stored?.value ?? initial.value);
  const [checked, setChecked] = useState(false);
  const [conflict, setConflict] = useState<FormConflict<T> | null>(null);
  const action = useAction();
  const problems = check(value);

  useEffect(() => {
    if (!isSame(value, base.value)) drafts.keep(name, subject, { base, value });
  }, [name, subject, base, value]);

  function send(content: T, on: Version<T>) {
    void action.run(async () => {
      try {
        await save(content, on.revision);
        drafts.forget(name);
      } catch (cause) {
        if (!reload || !isOutdated(cause)) throw cause;

        setConflict({ base: on.value, theirs: await reload() });
      }
    });
  }

  return {
    value,
    problems: checked ? problems : {},
    restored: stored !== null,
    busy: action.busy,
    failure: action.failure,
    conflict,
    set: (change) => setValue((current) => ({ ...current, ...(typeof change === 'function' ? change(current) : change) })),
    submit() {
      setChecked(true);

      if (Object.keys(problems).length === 0) send(value, base);
    },
    keepMine() {
      if (!conflict) return;

      const merged = mergeChanges(conflict.base, value, conflict.theirs.value);

      setValue(merged);
      setBase(conflict.theirs);
      setConflict(null);
      send(merged, conflict.theirs);
    },
    takeTheirs() {
      if (!conflict) return;

      setValue(conflict.theirs.value);
      setBase(conflict.theirs);
      setConflict(null);
    },
    cancel() {
      drafts.forget(name);
      onCancel();
    }
  };
}
