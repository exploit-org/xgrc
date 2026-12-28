import { API } from '../../constant/api.ts';
import { DEFAULT_CURRENCY } from '../../constant/register.ts';
import { riskDetail, type Estimate, type RiskDetail, type RiskMoney, type RiskState } from '../../model/api.gen.ts';
import { api, record } from '../../service/application.ts';
import { toRiskChange } from '../../service/risks.ts';
import { say } from '../../service/toast.ts';
import { text, type Dictionary } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { checks, problemsOf } from '../../util/check.ts';
import { formatMoney } from '../../util/money.ts';
import { itemPath } from '../../util/path.ts';
import { useAction } from '../../util/useAction.ts';
import { useForm, type Version } from '../../util/useForm.ts';
import type { FieldNames } from '../form/Conflict.tsx';
import { NumberField, TextField } from '../form/Fields.tsx';
import { Form, FormFailure } from '../form/Form.tsx';

/** Low, likely and high, as the person typed them. */
type Three = readonly [string, string, string];
type MoneyInput = {
  readonly loss: Three;
  readonly frequency: Three;
  readonly protectedLoss: Three;
  readonly protectedFrequency: Three;
  readonly price: string;
  readonly basis: string;
};

const EMPTY: Three = ['', '', ''];
const LIKELY = 1;

type MoneyFormProps = { readonly risk: RiskDetail; onClose(): void };

export function MoneyForm({ risk, onClose }: MoneyFormProps) {
  const { id } = risk.summary;
  const { state } = risk;
  const check = checks(text.problem, toDay(Date.now()));
  const removal = useAction();
  const currency = state.money?.currency ?? DEFAULT_CURRENCY;

  async function store(money: RiskMoney | null, revision: number) {
    const latest = toRiskChange(await api.read(itemPath(API.risks, id), riskDetail));

    await record('PUT', itemPath(API.risks, id), riskDetail, { ...latest, money, revision });
    say(text.common.saved);
    onClose();
  }

  const form = useForm<MoneyInput>({
    name: `money/${id}`,
    initial: versionOf(state),
    reload: async () => versionOf((await api.read(itemPath(API.risks, id), riskDetail)).state),
    check: ({ loss, frequency, protectedLoss, protectedFrequency, price, basis }) =>
      problemsOf({
        loss: problemOf(loss, text.problem),
        frequency: problemOf(frequency, text.problem),
        protectedLoss: problemOf(protectedLoss, text.problem),
        protectedFrequency: problemOf(protectedFrequency, text.problem) ?? (yearly(protectedLoss, protectedFrequency) > yearly(loss, frequency) ? text.money.notHigher : undefined),
        price: price === '' || Number(price) < 0 || Number.isNaN(Number(price)) ? text.problem.zeroOrMore : undefined,
        basis: check.text(basis)
      }),
    save: (input, revision) => store(moneyOf(input, currency), revision),
    onCancel: onClose
  });
  const { value, problems, set } = form;
  const without = yearly(value.loss, value.frequency);
  const withProtection = yearly(value.protectedLoss, value.protectedFrequency);

  return (
    <>
      <Form form={form} names={useNames()}>
        <ThreeFields label={text.money.cost} value={value.loss} problem={problems.loss} onChange={(loss) => set({ loss })} />
        <ThreeFields label={text.money.chance} hint={text.money.chanceHint} value={value.frequency} problem={problems.frequency} onChange={(frequency) => set({ frequency })} />
        <ThreeFields label={`${text.money.protected}: ${text.money.cost}`} value={value.protectedLoss} problem={problems.protectedLoss} onChange={(protectedLoss) => set({ protectedLoss })} />
        <ThreeFields label={`${text.money.protected}: ${text.money.chance}`} value={value.protectedFrequency} problem={problems.protectedFrequency} onChange={(protectedFrequency) => set({ protectedFrequency })} />
        {without > 0 && (
          <div class="number" role="status">
            <b>{formatMoney(without, currency)}</b> {text.money.without}
            {withProtection > 0 && (
              <>
                <br />
                <b>{formatMoney(withProtection, currency)}</b> {text.money.with}
              </>
            )}
          </div>
        )}
        <NumberField label={text.money.price} value={value.price} problem={problems.price} onChange={(price) => set({ price })} />
        <TextField label={text.money.basis} value={value.basis} placeholder={text.money.basisPlaceholder} problem={problems.basis} onChange={(basis) => set({ basis })} />
      </Form>
      {state.money && (
        <div class="after-lines">
          <button type="button" class="button" disabled={removal.busy} onClick={() => void removal.run(() => store(null, state.revision))}>
            {text.money.remove}
          </button>
          <FormFailure failure={removal.failure} />
        </div>
      )}
    </>
  );
}

type ThreeFieldsProps = { readonly label: string; readonly hint?: string; readonly value: Three; readonly problem?: string; onChange(value: Three): void };

function ThreeFields({ label, hint, value: [low, likely, high], problem, onChange }: ThreeFieldsProps) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div class="three">
        <NumberField label={text.money.atLeast} value={low} invalid={problem !== undefined} onChange={(next) => onChange([next, likely, high])} />
        <NumberField label={text.money.likely} value={likely} invalid={problem !== undefined} onChange={(next) => onChange([low, next, high])} />
        <NumberField label={text.money.atMost} value={high} invalid={problem !== undefined} onChange={(next) => onChange([low, likely, next])} />
      </div>
      {problem ? (
        <p class="problem" role="alert">
          {problem}
        </p>
      ) : (
        hint && <p class="hint">{hint}</p>
      )}
    </fieldset>
  );
}

function useNames(): FieldNames<MoneyInput> {
  const range = (value: Three) => value.join(' – ');

  return {
    loss: [text.money.cost, range],
    frequency: [text.money.chance, range],
    protectedLoss: [`${text.money.protected}: ${text.money.cost}`, range],
    protectedFrequency: [`${text.money.protected}: ${text.money.chance}`, range],
    price: [text.money.price, String],
    basis: [text.money.basis, String]
  };
}

function problemOf(values: Three, words: Dictionary['problem']): string | undefined {
  const [low, likely, high] = values.map(Number) as [number, number, number];

  if (![low, likely, high].every((value) => value > 0)) return words.number;

  return low <= likely && likely <= high ? undefined : words.order;
}

/** The likely loss of a year, only for the form. The server calculates the ranges. */
function yearly(loss: Three, frequency: Three): number {
  return Number(loss[LIKELY]) * Number(frequency[LIKELY]) || 0;
}

function moneyOf({ loss, frequency, protectedLoss, protectedFrequency, price, basis }: MoneyInput, currency: string): RiskMoney {
  const estimate = ([low, likely, high]: Three): Estimate => ({ low: Number(low), likely: Number(likely), high: Number(high), basis: basis.trim() });

  return {
    currency,
    loss: estimate(loss),
    frequency: estimate(frequency),
    protectedLoss: estimate(protectedLoss),
    protectedFrequency: estimate(protectedFrequency),
    protectionCost: Number(price)
  };
}

function versionOf({ revision, recordedBy, money }: RiskState): Version<MoneyInput> {
  const three = (estimate: Estimate | undefined): Three => (estimate ? [String(estimate.low), String(estimate.likely), String(estimate.high)] : EMPTY);

  return {
    revision,
    by: recordedBy.name,
    value: {
      loss: three(money?.loss),
      frequency: three(money?.frequency),
      protectedLoss: three(money?.protectedLoss),
      protectedFrequency: three(money?.protectedFrequency),
      price: money ? String(money.protectionCost) : '',
      basis: money?.loss.basis ?? ''
    }
  };
}
