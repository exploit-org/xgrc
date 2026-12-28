import type { ComponentChildren, TargetedKeyboardEvent, TargetedSubmitEvent } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { RequestFailure } from '../../model/failure.ts';
import { isOutdated } from '../../service/amend.ts';
import { text } from '../../text/text.ts';
import { explainFailure } from '../../util/failure.ts';
import type { FormState } from '../../util/useForm.ts';
import { BusyLabel } from '../common/BusyLabel.tsx';
import { Conflict, type FieldNames } from './Conflict.tsx';

const FIRST_FIELD = 'input:not([type=file]), textarea, select';

type FormProps<T extends object> = {
  readonly form: FormState<T>;
  /** Names of the fields for the comparison with the change of another person. */
  readonly names?: FieldNames<T>;
  readonly action?: string;
  /** There is nothing to send yet. */
  readonly disabled?: boolean;
  readonly children: ComponentChildren;
};

/** The frame of every form: fields, what went wrong, and the two buttons. */
export function Form<T extends object>({ form, names, action, disabled = false, children }: FormProps<T>) {
  const element = useRef<HTMLFormElement>(null);
  const problems = Object.keys(form.problems).length;

  useEffect(() => {
    if (problems > 0) element.current?.querySelector<HTMLElement>('[aria-invalid=true], fieldset[aria-describedby] input')?.focus();
  }, [problems > 0]);

  // The cursor waits in the first field. On a phone it would open the keyboard over the form.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) element.current?.querySelector<HTMLElement>(FIRST_FIELD)?.focus({ preventScroll: true });
  }, []);

  function sendWithKeys(event: TargetedKeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) event.currentTarget.requestSubmit();
  }

  function submit(event: TargetedSubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    form.submit();
  }

  return (
    <form ref={element} class="form" noValidate onSubmit={submit} onKeyDown={sendWithKeys}>
      {form.restored && (
        <p class="hint" role="status">
          {text.common.restored}
        </p>
      )}
      {children}
      {form.conflict && names && <Conflict form={form} conflict={form.conflict} names={names} />}
      <FormFailure failure={form.failure} />
      <div class="foot">
        <button type="submit" class="button button-main" disabled={disabled || form.busy || form.conflict !== null}>
          <BusyLabel busy={form.busy} idle={action ?? text.common.save} active={text.common.saving} />
        </button>
        <button type="button" class="button" onClick={form.cancel}>
          {text.common.cancel}
        </button>
      </div>
    </form>
  );
}

export function FormFailure({ failure }: { readonly failure: RequestFailure | null }) {
  if (!failure) return null;

  const known = failure.line === null ? explainFailure(failure.code, failure.details) : text.file.secretIn(failure.line);
  const details = isOutdated(failure) ? text.failure.changedNow : known;
  // A conflict is a change of somebody else only when the server says so. Everything else is a rule.
  const kind = failure.kind === 'conflict' && !isOutdated(failure) ? 'rejected' : failure.kind;

  return (
    <p class="problem" role="alert">
      {text.failure.titles[kind]}. {details}
    </p>
  );
}
