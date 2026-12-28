import type { Week } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { COLOR_OF } from '../../util/square.ts';
import { formatDay } from '../../util/time.ts';

/** Half a year of one control. The oldest week is on the left. */
export function Weeks({ weeks }: { readonly weeks: readonly Week[] }) {
  const labelOf = ({ from, status }: Week) => text.control.weekOf(formatDay(from), text.status[status]);

  return (
    <ol class="weeks">
      {weeks.map((week) => (
        <li key={week.from}>
          <i class="square" data-color={COLOR_OF[week.status]} role="img" aria-label={labelOf(week)} title={labelOf(week)} />
        </li>
      ))}
    </ol>
  );
}
