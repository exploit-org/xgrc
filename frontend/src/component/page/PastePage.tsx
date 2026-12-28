import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { computer, personSummary, vendorDetail, vendorSummary, type OwnerInput, type PersonSummary } from '../../model/api.gen.ts';
import { RequestFailure } from '../../model/failure.ts';
import { api, cache, drafts } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { say } from '../../service/toast.ts';
import { useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { guessColumns, looksLikeHeader, NO_VALUES, readDay, readRows, type ColumnOf, type PasteKind, type Values } from '../../util/paste.ts';
import { personNamed } from '../../util/person.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { parseTable } from '../../util/table-text.ts';
import { useForm } from '../../util/useForm.ts';
import { useResource } from '../../util/useResource.ts';
import { PageTop } from '../common/PageTop.tsx';
import { Share } from '../common/Share.tsx';
import { AreaField } from '../form/Fields.tsx';
import { Form } from '../form/Form.tsx';
import { PasteColumns } from '../paste/PasteColumns.tsx';
import { PastePreview } from '../paste/PastePreview.tsx';

const COMPUTERS = array(computer);
const VENDORS = array(vendorSummary);
const PEOPLE = array(personSummary);
const TABS = { computer: 'computers', vendor: 'vendors' } as const;

type Input = { readonly source: string; readonly header: boolean; readonly columns: ColumnOf; readonly forAll: Values };
type Progress = { readonly done: number; readonly total: number; readonly failed: ReadonlyMap<string, string> };

/** Rows from a spreadsheet. Nothing is created before the person has seen the preview and pressed the button. */
export function PastePage({ kind }: { readonly kind: PasteKind }) {
  const words = text.paste;
  const myself = useMyself();
  const [progress, setProgress] = useState<Progress | null>(null);
  const people = useResource(API.people, PEOPLE).data ?? [];
  const known = useKnown(kind);
  const name = `paste/${kind}`;
  const back = () => openPage('assets', { tab: TABS[kind] });
  const form = useForm<Input>({
    name,
    initial: { revision: 0, by: '', value: { source: '', header: false, columns: guessColumns(null, kind, 0), forAll: { ...NO_VALUES, owner: myself.name, issuedOn: toDay(Date.now()) } } },
    check: () => ({}),
    save: () => importRows(),
    onCancel: back
  });
  const { value, set } = form;
  const { source, header, columns, forAll } = value;
  const table = parseTable(source);
  const rows = readRows(header ? table.slice(1) : table, { kind, columns, forAll, known: known ?? [], isPerson: (written) => personNamed(written, people) !== null, words });
  const ready = rows.filter(({ problems }) => problems.length === 0);

  /** The first paste decides about the columns. Later changes of the person stay. */
  function paste(next: string) {
    const [first = []] = parseTable(next);
    const named = looksLikeHeader(first, kind);

    set(source === '' ? { source: next, header: named, columns: guessColumns(named ? first : null, kind, first.length) } : { source: next });
  }

  async function importRows() {
    const failed = new Map<string, string>();

    setProgress({ done: 0, total: ready.length, failed });

    for (const [index, row] of ready.entries()) {
      try {
        await createRow(kind, row.values, people);
      } catch (cause) {
        // A lost session ends everything. The rows that are already there show as known after the sign-in.
        if (cause instanceof RequestFailure && cause.kind === 'signedOut') throw cause;

        failed.set(row.values[kind === 'computer' ? 'serial' : 'name'], cause instanceof RequestFailure ? cause.details || text.failure.titles[cause.kind] : text.failure.titles.server);
      }

      setProgress({ done: index + 1, total: ready.length, failed });
    }

    cache.changed();
    say(words.finished(ready.length - failed.size));

    if (failed.size === 0) {
      drafts.forget(name);
      back();
    }
  }

  return (
    <>
      <PageTop title={words.titles[kind]} crumbs={[[text.assets.tabs[TABS[kind]], pathOf('assets', { tab: TABS[kind] })]]} here={words.open} />
      <Form form={form} action={words.action(ready.length)} disabled={ready.length === 0 || known === null}>
        <AreaField label={words.label} value={source} placeholder={words.placeholder[kind]} onChange={paste} />
        {table.length > 0 && (
          <>
            <label class="check">
              <input type="checkbox" checked={header} onChange={() => set({ header: !header })} />
              <span>{words.header}</span>
            </label>
            <PasteColumns kind={kind} first={table[0] ?? []} columns={columns} forAll={forAll} onColumns={(next) => set({ columns: next })} onForAll={(next) => set({ forAll: next })} />
            <PastePreview kind={kind} rows={rows} failed={progress?.failed ?? new Map()} />
          </>
        )}
        {progress && (
          <div role="status">
            <Share value={progress.done} max={progress.total} label={text.common.saving} />
            <p class="hint number">
              {words.progress(progress.done, progress.total)} {progress.failed.size > 0 && words.failed(progress.failed.size)}
            </p>
          </div>
        )}
      </Form>
    </>
  );
}

/** Null until the list is here, because without it a repeated row would look new. */
function useKnown(kind: PasteKind): readonly string[] | null {
  const computers = useResource(kind === 'computer' ? API.computers : null, COMPUTERS).data;
  const vendors = useResource(kind === 'vendor' ? API.vendors : null, VENDORS).data;

  return kind === 'computer' ? (computers?.map(({ serialNumber }) => serialNumber) ?? null) : (vendors?.map(({ name }) => name) ?? null);
}

/** A name from the list becomes that person, who is asked first. Any other name stays a name, such as a team. */
function ownerOf(written: string, people: readonly PersonSummary[]): OwnerInput {
  const person = personNamed(written, people);

  return person ? { personId: person.id, name: person.name } : { personId: null, name: written };
}

function createRow(kind: PasteKind, { serial, model, holder, issuedOn, name, purpose, owner }: Values, people: readonly PersonSummary[]): Promise<unknown> {
  if (kind === 'computer') return api.change('POST', API.computers, computer, { model, serialNumber: serial, holderId: personNamed(holder, people)?.id ?? null, issuedOn: holder ? readDay(issuedOn) : null, returnedOn: null, wipedOn: null });

  return api.change('POST', API.vendors, vendorDetail, {
    name,
    purpose,
    owner: ownerOf(owner, people),
    data: [],
    canChange: false,
    stops: [],
    override: null,
    usedSince: null,
    agreement: null,
    assurances: [],
    fallback: null,
    subservice: false,
    // The table says nothing about data and access, so a person has to look at each one first.
    approve: false
  });
}
