import { useState } from 'preact/hooks';
import type { Fix } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { piecesOf, placesIn, splitShell } from '../../util/shell.ts';
import { CopyButton } from '../common/CopyButton.tsx';
import { Mark } from '../common/Square.tsx';
import { Tabs } from '../common/Tabs.tsx';

type FixesProps = { readonly fixes: readonly Fix[]; /** What the repair can break. */ readonly care: string | null };

/** Ways to fix it, the best one first. Names in them come from strangers, so all of it is only ever text. */
export function Fixes({ fixes, care }: FixesProps) {
  const [chosen, setChosen] = useState('0');
  const fix = fixes[Number(chosen)] ?? fixes[0];

  if (!fix) return null;

  return (
    <div class="fixes">
      {fixes.length > 1 && <Tabs label={text.finding.ways} value={String(fixes.indexOf(fix))} tabs={fixes.map(({ name }, index) => ({ id: String(index), name }))} onChange={setChosen} />}
      <Way fix={fix} />
      {care && (
        <p class="care">
          <Mark color="wait" />
          <span>{care}</span>
        </p>
      )}
    </div>
  );
}

function Way({ fix: { kind, language, text: content } }: { readonly fix: Fix }) {
  if (kind === 'STEPS')
    return (
      <ol class="step-list">
        {content.split('\n').map((step) => (
          <li key={step}>
            <Marked content={step} />
          </li>
        ))}
      </ol>
    );

  return language === 'SHELL' ? <Shell content={content} /> : <Code content={content} />;
}

/** A comment is there to be read, and only the command is copied. */
function Shell({ content }: { readonly content: string }) {
  return (
    <>
      {splitShell(content).map(({ comments, command }, index) => (
        <div key={index} class="shell-part">
          {comments.map((comment) => (
            <p key={comment}>
              <Marked content={comment} />
            </p>
          ))}
          {command && <Code content={command} />}
        </div>
      ))}
    </>
  );
}

/** Copied exactly as it is shown, also with a place that still needs a value. */
function Code({ content }: { readonly content: string }) {
  const places = placesIn(content);

  return (
    <>
      <div class="command">
        <code>
          <Marked content={content} />
        </code>
        <CopyButton value={content} />
      </div>
      {places.length > 0 && <p class="hint open-question">{text.finding.fillIn(places)}</p>}
    </>
  );
}

function Marked({ content }: { readonly content: string }) {
  return <>{piecesOf(content).map((piece, index) => (piece.isPlace ? <mark key={index}>{piece.text}</mark> : piece.text))}</>;
}
