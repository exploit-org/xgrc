type RiskMeterProps = { readonly level: string; readonly rank: number; readonly ranks: number; readonly aboveLimit: boolean };

/** The level in words. The bar only helps the eye. */
export function RiskMeter({ level, rank, ranks, aboveLimit }: RiskMeterProps) {
  return (
    <span class="meter" data-above={aboveLimit || undefined}>
      <svg viewBox={`0 0 ${ranks} 1`} preserveAspectRatio="none" aria-hidden="true">
        <rect width={rank + 1} height="1" />
      </svg>
      <span>{level}</span>
    </span>
  );
}
