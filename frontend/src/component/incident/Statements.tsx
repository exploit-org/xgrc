import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { incidentStatement, incidentStatementPreview, type IncidentStatement, type IncidentStatementPreview } from '../../model/api.gen.ts';
import { cache, recordAtOnce } from '../../service/application.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { addDays, daysUntil, toDay } from '../../util/calendar.ts';
import { array } from '../../util/schema.ts';
import { formatDay } from '../../util/time.ts';
import { useResource } from '../../util/useResource.ts';
import { Fact, Facts } from '../common/Facts.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { Box, Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { DayField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

const STATEMENTS = array(incidentStatement);

/** Periods for which somebody has confirmed the list. Without a single incident it is the only proof there is. */
export function Statements({ since }: { readonly since: string }) {
  const words = text.statement;
  const lead = useLead();
  const statements = useResource(API.incidentStatements, STATEMENTS).data;
  const [open, setOpen] = useState(false);
  // Before the first whole day there is nothing that somebody could confirm.
  const isPossible = since < toDay(Date.now());

  if (!statements) return null;

  return (
    <Section
      title={words.title}
      action={
        lead &&
        isPossible &&
        !open && (
          <button type="button" class="button" onClick={() => setOpen(true)}>
            {words.open}
          </button>
        )
      }
    >
      {open && (
        <Box>
          <StatementForm since={since} last={statements[0] ?? null} onClose={() => setOpen(false)} />
        </Box>
      )}
      {statements.length === 0 && !open && <p class="dim">{words.none}</p>}
      <StatementLines statements={statements} />
    </Section>
  );
}

function StatementLines({ statements }: { readonly statements: readonly IncidentStatement[] }) {
  const words = text.statement;
  const { shown, more } = useFold(statements);

  return (
    <>
      <Lines label={words.title}>
        {shown.map(({ from, to, incidents, confirmedBy, confirmedAt }) => (
          <Line key={confirmedAt} name={`statement/${confirmedAt}`} start={<Mark color="ok" />} title={words.range(formatDay(from), formatDay(to))} detail={words.result(incidents)} end={words.by(confirmedBy.name, formatDay(confirmedAt))} />
        ))}
      </Lines>
      {more}
    </>
  );
}

type Period = { readonly from: string; readonly to: string };

/** The next period begins where the last one ended, and the first one with the year or with the records. Today is not over yet. */
function nextPeriod(last: IncidentStatement | null, since: string, yesterday: string): Period {
  const start = last ? addDays(last.to, 1) : `${yesterday.slice(0, 4)}-01-01`;
  const from = start < since ? since : start;

  return { from: from > yesterday ? yesterday : from, to: yesterday };
}

type StatementFormProps = { readonly since: string; readonly last: IncidentStatement | null; onClose(): void };

function StatementForm({ since, last, onClose }: StatementFormProps) {
  const words = text.statement;
  const yesterday = addDays(toDay(Date.now()), -1);
  const [{ from, to }, setPeriod] = useState(() => nextPeriod(last, since, yesterday));
  const problem = from === '' || to === '' ? text.problem.required : to < from ? words.order : to > yesterday ? words.over : from < since ? words.before(formatDay(since)) : undefined;
  const { data: preview, failure } = useResource(problem ? null : `${API.incidentStatements}/preview?${new URLSearchParams({ from, to })}`, incidentStatementPreview);

  async function save() {
    if (!preview) return;

    try {
      await recordAtOnce('POST', API.incidentStatements, incidentStatement, { from, to, digest: preview.digest });
    } catch (cause) {
      // The numbers have changed, so the person has to see the new ones before the next try.
      cache.changed();

      throw cause;
    }
  }

  return (
    <InlineForm initial={null} action={!preview ? words.confirm : preview.incidents > 0 ? words.confirmSome(preview.incidents) : words.confirmNone} check={() => problem ?? (preview ? undefined : text.common.loading)} onSave={save} onClose={onClose}>
      {() => (
        <>
          <div class="field-grid">
            <DayField label={words.from} value={from} problem={problem} onChange={(next) => setPeriod({ from: next, to })} />
            <DayField label={words.to} value={to} onChange={(next) => setPeriod({ from, to: next })} />
          </div>
          {preview && <Preview preview={preview} />}
          {preview && preview.gapDays >= daysOf(preview) && <p class="open-question">{words.unwatched}</p>}
          <FormFailure failure={failure} />
        </>
      )}
    </InlineForm>
  );
}

/** Both the first and the last day count. */
function daysOf({ from, to }: Period): number {
  return daysUntil(to, Date.parse(from)) + 1;
}

/** What an auditor compares the word of the person with. */
function Preview({ preview: { reports, dismissed, incidents, sourcesWatched, gapDays, brokenControls } }: { readonly preview: IncidentStatementPreview }) {
  const words = text.statement;
  const numbers = [
    [words.reports, reports],
    [words.dismissed, dismissed],
    [words.incidents, incidents],
    [words.sources, sourcesWatched],
    [words.gaps, gapDays],
    [words.broken, brokenControls]
  ] as const;

  return (
    <Facts>
      {numbers.map(([name, count]) => (
        <Fact key={name} name={name}>
          {count}
        </Fact>
      ))}
    </Facts>
  );
}
