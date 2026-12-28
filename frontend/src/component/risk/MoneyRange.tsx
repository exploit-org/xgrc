import type { ComponentChildren } from 'preact';
import type { YearlyLoss } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { formatMoney, positionOn } from '../../util/money.ts';

const ROOM = 1.05;

type MoneyRangeProps = { readonly name: ComponentChildren; readonly label: string; readonly loss: YearlyLoss; readonly end: number; readonly currency: string; readonly without?: boolean };

/** The range from low to high, with a line at the most likely loss. */
export function MoneyRange({ name, label, loss: { low, likely, high }, end, currency, without }: MoneyRangeProps) {
  const at = (value: number) => positionOn(end * ROOM, value);
  const format = (value: number) => formatMoney(value, currency);

  return (
    <div class="money">
      <span class="dim">{name}</span>
      <svg class="range" data-without={without || undefined} viewBox="0 0 100 16" preserveAspectRatio="none" role="img" aria-label={text.risks.moneyLabel(label, format(low), format(likely), format(high))}>
        <title>{text.risks.range(format(low), format(high))}</title>
        <rect class="range-track" y="3" width="100" height="10" />
        <rect class="range-value" x={at(low)} y="3" width={at(high) - at(low)} height="10" />
        <rect class="range-likely" x={at(likely)} width="1" height="16" />
      </svg>
      <span class="number">{text.risks.about(format(likely))}</span>
    </div>
  );
}
