import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MAX_DOCUMENT_LENGTH } from '../../../constant/register.ts';
import type { IconName } from '../../../constant/icons.ts';
import { text } from '../../../text/text.ts';
import { continueList, mark, type MarkKind, type Selection } from '../../../util/markdown-edit.ts';
import { Icon } from '../../common/Icon.tsx';
import { Markdown } from '../../common/Markdown.tsx';

const TOOLS: readonly { readonly kind: MarkKind; readonly icon: IconName }[] = [
  { kind: 'heading', icon: 'heading' },
  { kind: 'bold', icon: 'bold' },
  { kind: 'italic', icon: 'italic' },
  { kind: 'list', icon: 'list' },
  { kind: 'numbers', icon: 'numbers' },
  { kind: 'link', icon: 'link' }
];
const KEYS: Readonly<Record<string, MarkKind>> = { b: 'bold', i: 'italic', k: 'link' };

type DocumentEditorProps = { readonly markdown: string; onChange(markdown: string, group?: string): void };

/** A text in Markdown on the left and the finished page on the right. */
export function DocumentEditor({ markdown, onChange }: DocumentEditorProps) {
  const words = text.policyEditor;
  const field = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState<Selection | null>(null);

  // The browser puts the cursor at the end after the value changes, and the person is still in the middle.
  useLayoutEffect(() => {
    if (!cursor) return;

    field.current?.focus();
    field.current?.setSelectionRange(cursor.start, cursor.end);
  }, [cursor]);

  function apply(edit: (selection: Selection) => Selection | null): boolean {
    const { value, selectionStart, selectionEnd } = field.current!;
    const next = edit({ text: value, start: selectionStart, end: selectionEnd });

    if (!next) return false;

    onChange(next.text);
    setCursor(next);

    return true;
  }

  function press(event: KeyboardEvent) {
    const kind = event.metaKey || event.ctrlKey ? KEYS[event.key.toLowerCase()] : undefined;

    if (kind) {
      event.preventDefault();
      apply((selection) => mark(selection, kind));
    }

    if (event.key === 'Enter' && !event.shiftKey && apply(continueList)) event.preventDefault();
  }

  return (
    <div class="document-editor">
      <div>
        <div class="toolbar" role="toolbar" aria-label={words.format}>
          {TOOLS.map(({ kind, icon }) => (
            <button key={kind} type="button" class="icon-button" title={words.marks[kind]} aria-label={words.marks[kind]} onMouseDown={(event) => event.preventDefault()} onClick={() => apply((selection) => mark(selection, kind))}>
              <Icon name={icon} />
            </button>
          ))}
        </div>
        <textarea ref={field} class="markdown-field" data-place="markdown" aria-label={text.policyForm.text} value={markdown} maxLength={MAX_DOCUMENT_LENGTH} spellcheck onInput={(event) => onChange(event.currentTarget.value, 'markdown')} onKeyDown={press} />
      </div>
      <div class="document-preview" role="region" aria-label={text.policyForm.preview}>
        <Markdown source={markdown} />
      </div>
    </div>
  );
}
