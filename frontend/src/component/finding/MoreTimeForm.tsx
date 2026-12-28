import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import { findingDetail, type MoreTime } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { formatDay, formatNearDay } from '../../util/time.ts';
import { Box } from '../common/PageTop.tsx';
import { AreaField, DayField, Options } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

const OTHER = 'other';

type Choice = readonly [string, ComponentChildren];
type Wish = { readonly reason: string; /** A day that the server offers, or OTHER. */ readonly choice: string; readonly day: string };
type MoreTimeFormProps = { readonly findingId: string; readonly moreTime: MoreTime; onClose(): void };

/** The server offers the lengths, less for something dangerous. A second person decides. */
export function MoreTimeForm({ findingId, moreTime: { from, until: last, options }, onClose }: MoreTimeFormProps) {
  const words = text.finding;
  const now = Date.now();
  const dayOf = ({ choice, day }: Wish) => (choice === OTHER ? day : choice);
  const isOutside = (wish: Wish) => dayOf(wish) < from || dayOf(wish) > last;
  const problemOf = (wish: Wish) => {
    if (wish.reason.trim() === '') return text.problem.required;

    return isOutside(wish) ? words.outside(formatDay(from), formatDay(last)) : undefined;
  };
  const choices: readonly Choice[] = [
    ...options.map(({ length, until }): Choice => [
      until,
      <>
        {words.lengths[length]}
        <small>{formatNearDay(until, now)}</small>
      </>
    ]),
    [OTHER, words.otherDate]
  ];

  return (
    <Box>
      <h2>{words.moreTime}</h2>
      <InlineForm<Wish>
        initial={{ reason: '', choice: options[0]?.until ?? OTHER, day: options.at(-1)?.until ?? from }}
        action={text.approvals.send}
        check={problemOf}
        onSave={(wish) => record('POST', itemPath(API.findings, findingId, 'exception'), findingDetail, { reason: wish.reason.trim(), until: dayOf(wish) })}
        onClose={onClose}
      >
        {(wish, set, problem) => {
          const isReasonMissing = wish.reason.trim() === '';

          return (
            <>
              <AreaField label={words.why} placeholder={words.whyHint} value={wish.reason} problem={isReasonMissing ? problem : undefined} onChange={(reason) => set({ ...wish, reason })} />
              <Options label={text.common.until} value={wish.choice} options={choices} onChange={(choice) => set({ ...wish, choice })} />
              {wish.choice === OTHER && <DayField label={words.otherDate} value={wish.day} min={from} max={last} problem={isReasonMissing ? undefined : problem} onChange={(day) => set({ ...wish, day })} />}
            </>
          );
        }}
      </InlineForm>
    </Box>
  );
}
