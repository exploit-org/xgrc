type ShareProps = { readonly value: number; readonly max: number; readonly label: string };

/** A bar that fills. It is drawn, because browsers color their own progress bars each in another way. */
export function Share({ value, max, label }: ShareProps) {
  const part = max === 0 ? 0 : Math.min(Math.max(value / max, 0), 1);

  return (
    <svg class="share" viewBox="0 0 100 1" preserveAspectRatio="none" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}>
      <rect width={part * 100} height="1" />
    </svg>
  );
}
