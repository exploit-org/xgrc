import { useState } from 'preact/hooks';
import type { RiskDetail, YearlyMoney } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { formatMoney } from '../../util/money.ts';
import { More } from '../common/Facts.tsx';
import { MoneyForm } from './MoneyForm.tsx';
import { MoneyRange } from './MoneyRange.tsx';

/** For a decision that needs numbers. Most risks do without them. */
export function Money({ risk, mayChange }: { readonly risk: RiskDetail; readonly mayChange: boolean }) {
  const [open, setOpen] = useState(false);

  if (!risk.yearly && !mayChange) return null;

  return (
    <More title={text.money.title}>
      {risk.yearly && <Yearly yearly={risk.yearly} />}
      {open ? (
        <MoneyForm risk={risk} onClose={() => setOpen(false)} />
      ) : (
        mayChange && (
          <button type="button" class="button" onClick={() => setOpen(true)}>
            {risk.yearly ? text.common.change : text.money.add}
          </button>
        )
      )}
    </More>
  );
}

function Yearly({ yearly: { currency, unprotected, protected: reduced, protectedCounts } }: { readonly yearly: YearlyMoney }) {
  const words = text.risks;

  return (
    <div class="money-box">
      <MoneyRange name={words.without} label={words.without} loss={unprotected} end={unprotected.high} currency={currency} without />
      <MoneyRange name={words.with} label={words.with} loss={reduced} end={unprotected.high} currency={currency} />
      <p class="hint">{protectedCounts ? words.average(formatMoney(reduced.average, currency)) : words.notCounted}</p>
    </div>
  );
}
