type BusyLabelProps = { readonly busy: boolean; readonly idle: string; readonly active: string };

/** Both texts lie on top of each other, so the button keeps its width when the text changes. */
export function BusyLabel({ busy, idle, active }: BusyLabelProps) {
  return (
    <span class="busy-label">
      <span aria-hidden={busy}>{idle}</span>
      <span aria-hidden={!busy}>{active}</span>
    </span>
  );
}
