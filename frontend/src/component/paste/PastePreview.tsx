import { text } from '../../text/text.ts';
import { FIELDS, KEY_OF, type PasteKind, type PasteRow } from '../../util/paste.ts';
import { Mark } from '../common/Square.tsx';

type PastePreviewProps = { readonly kind: PasteKind; readonly rows: readonly PasteRow[]; readonly failed: ReadonlyMap<string, string> };

/** Every row as it will be added. A problem stands at its row. */
export function PastePreview({ kind, rows, failed }: PastePreviewProps) {
  const words = text.paste;
  const wrong = rows.filter(({ problems }) => problems.length > 0).length;
  const [title = 'name', ...details] = FIELDS[kind];

  return (
    <section>
      <h2 class="preview-title">{words.preview}</h2>
      <p role="status">
        {words.ready(rows.length - wrong)}
        {wrong > 0 && (
          <>
            <br />
            {words.wrong(wrong)}
          </>
        )}
      </p>
      <ul class="plain preview">
        {rows.map(({ values, problems }, index) => {
          const failure = failed.get(values[KEY_OF[kind]]);
          const all = failure === undefined ? problems : [failure];

          return (
            <li key={index}>
              <Mark color={all.length > 0 ? 'bad' : 'ok'} />
              <span>
                {values[title] || text.common.notSaid} <span class="dim">{details.map((field) => values[field]).filter(Boolean).join(', ')}</span>
                {all.map((problem) => (
                  <span key={problem} class="problem">
                    {problem}
                  </span>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
