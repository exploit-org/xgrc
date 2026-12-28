import { useEffect, useId, useRef } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { policyBlank, type PolicyBlank } from '../../model/api.gen.ts';
import { openPage } from '../../service/pages.ts';
import { fillBlanks } from '../../service/policies.ts';
import { say } from '../../service/toast.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useForm, type Problems } from '../../util/useForm.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { BusyLabel } from '../common/BusyLabel.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';

const BLANKS = array(policyBlank);
const WHOLE = /^[1-9]\d{0,5}$/;

type Values = Readonly<Record<string, string>>;

/** Every blank of all drafts, each once. @param wanted the one that a link leads to */
export function BlanksPage({ wanted }: { readonly wanted: string }) {
  return <Answer state={useResource(API.policyBlanks, BLANKS)}>{(blanks) => <Blanks blanks={blanks} wanted={wanted} />}</Answer>;
}

function Blanks({ blanks, wanted }: { readonly blanks: readonly PolicyBlank[]; readonly wanted: string }) {
  const words = text.policyBlanks;
  const office = useOffice();
  const element = useRef<HTMLFormElement>(null);
  const leave = () => openPage(office ? 'policies' : 'home');
  const form = useForm<Values>({
    name: 'policy-blanks',
    initial: { revision: 0, value: Object.fromEntries(blanks.map(({ name, value }) => [name, value ?? ''])), by: '' },
    check: (values) => problemsOf(blanks, values),
    async save(values) {
      const { blanks: left, submitted } = await fillBlanks(filledIn(blanks, values));

      say(submitted.length > 0 ? words.submitted(submitted.length) : text.common.saved);

      if (left.length === 0) leave();
    },
    onCancel: leave
  });
  const valueOf = (name: string) => form.value[name] ?? '';
  const useUsual = () => form.set((values) => Object.fromEntries(blanks.filter(({ name, usual }) => !values[name]?.trim() && usual.length > 0).map(({ name, usual }) => [name, usual[0]!])));

  useEffect(() => {
    if (wanted) element.current?.querySelector<HTMLElement>(`[name="${CSS.escape(wanted)}"]`)?.focus();
  }, [wanted]);

  return (
    <>
      <PageTop title={words.title} crumbs={[office ? [text.policies.title, pathOf('policies')] : [text.nav.work, pathOf('home')]]}>
        {blanks.some(({ usual }) => usual.length > 0) && (
          <button type="button" class="button" onClick={useUsual}>
            {words.usual}
          </button>
        )}
      </PageTop>
      {blanks.length === 0 ? (
        <p class="empty">{words.empty}</p>
      ) : (
        <form
          ref={element}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.submit();
          }}
        >
          <ul class="blanks">
            {blanks.map((blank) => (
              <Blank key={blank.name} blank={blank} value={valueOf(blank.name)} problem={form.problems[blank.name]} onChange={(value) => form.set({ [blank.name]: value })} />
            ))}
          </ul>
          <FormFailure failure={form.failure} />
          <button type="submit" class="button button-main after-lines" disabled={form.busy || filledIn(blanks, form.value).length === 0}>
            <BusyLabel busy={form.busy} idle={text.common.save} active={text.common.saving} />
          </button>
        </form>
      )}
    </>
  );
}

/** An empty one stays a blank. It does not stop the others. */
function filledIn(blanks: readonly PolicyBlank[], values: Values) {
  return blanks.map(({ name }) => ({ name, value: values[name]?.trim() ?? '' })).filter(({ value }) => value !== '');
}

function problemsOf(blanks: readonly PolicyBlank[], values: Values): Problems<Values> {
  const isWrong = ({ name, unit }: PolicyBlank) => unit !== null && Boolean(values[name]?.trim()) && !WHOLE.test(values[name]!.trim());

  return Object.fromEntries(blanks.filter(isWrong).map(({ name }) => [name, text.policyBlanks.notWhole]));
}

type BlankProps = { readonly blank: PolicyBlank; readonly value: string; readonly problem: string | undefined; onChange(value: string): void };

function Blank({ blank: { name, unit, usual, rules }, value, problem, onChange }: BlankProps) {
  const words = text.policyBlanks;
  const id = useId();

  return (
    <li>
      <div class="blank-name">
        <label for={id}>{name.charAt(0).toUpperCase() + name.slice(1)}</label>
        <small>
          {rules.map(({ policyId, policyTitle, statementId }, index) => (
            <span key={`${policyId}/${statementId}`}>
              {index > 0 && ', '}
              <Link to={pathOf('policies', { id: policyId, rule: statementId ?? '' })} label={`${policyTitle}, ${statementId ?? words.outside}`}>
                {statementId ?? words.outside}
              </Link>
            </span>
          ))}
        </small>
      </div>
      <div class="blank-value">
        <input id={id} name={name} type="text" inputMode={unit ? 'numeric' : undefined} data-short={unit ? true : undefined} value={value} autoComplete="off" aria-invalid={problem !== undefined} aria-describedby={problem ? `${id}-note` : undefined} onInput={(event) => onChange(event.currentTarget.value)} />
        {unit && <span class="dim">{words.units[unit]}</span>}
        {problem && (
          <p id={`${id}-note`} class="problem" role="alert">
            {problem}
          </p>
        )}
      </div>
      <div class="buttons">
        {usual.map((option) => (
          <button key={option} type="button" class="button small" onClick={() => onChange(option)}>
            {option}
          </button>
        ))}
      </div>
    </li>
  );
}
