import type { Change } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { Moment } from './Day.tsx';
import { More } from './Facts.tsx';
import { useFieldWords } from './FieldWords.ts';

/** Who changed what, and who agreed. The first step is the creation and has no changes. */
export function History({ changes }: { readonly changes: readonly Change[] }) {
  const words = useFieldWords();
  const { created, changeFrom } = text.assets;

  return (
    <More title={text.common.history}>
      <ol class="history">
        {changes.map(({ at, by, confirmedBy, changes: steps }, index) => (
          <li key={`${at}/${index}`}>
            <span class="dim">
              <Moment value={at} />, {by}
              {confirmedBy && `. ${text.approvals.decidedBy(confirmedBy, true)}`}
            </span>
            {steps.length === 0 && <span>{index === changes.length - 1 ? created : text.common.saved}</span>}
            {steps.map(({ field, from, to }) => (
              <span key={field}>
                {words.nameOf(field)}: {changeFrom(words.valueOf(field, from), words.valueOf(field, to))}
              </span>
            ))}
          </li>
        ))}
      </ol>
    </More>
  );
}
