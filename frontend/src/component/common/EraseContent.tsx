import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { contentUse, proposed, type EvidenceFile, type PrivateText } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { ReasonForm } from '../form/ReasonForm.tsx';
import { More } from './Facts.tsx';
import { TargetLink } from './TargetLink.tsx';
import { Box } from './PageTop.tsx';

const USES = array(contentUse);

/** One text or one file of a record that somebody could want to be gone. */
export type Erasable = { readonly kind: 'text' | 'file'; readonly id: string; readonly name: string; readonly words: string };

export function erasableText(name: string, content: PrivateText | null): readonly Erasable[] {
  return content?.text ? [{ kind: 'text', id: content.digest, name, words: content.text }] : [];
}

export function erasableFile(file: EvidenceFile | null): readonly Erasable[] {
  return file && !file.erased ? [{ kind: 'file', id: file.hash, name: text.file.erase.kinds.file, words: file.name ?? '' }] : [];
}

/** For a password or the name of a customer that nobody should have written down. It is rare, so it stays closed. */
export function EraseContent({ contents }: { readonly contents: readonly Erasable[] }) {
  const lead = useLead();
  const [open, setOpen] = useState<string | null>(null);
  const words = text.file.erase;
  const unique = [...new Map(contents.map((content) => [content.id, content])).values()];

  if (!lead || unique.length === 0) return null;

  return (
    <More title={words.title}>
      <ul class="erasable">
        {unique.map(({ kind, id, name, words: preview }) => (
          <li key={id}>
            <span class="dim">{name}</span>
            <span class="erasable-words">{preview}</span>
            <button type="button" class="link quiet" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
              {words.action}
              <span class="visually-hidden"> {name}</span>
            </button>
            {open === id && <EraseForm path={itemPath(kind === 'file' ? API.evidenceFiles : API.privateTexts, id)} onClose={() => setOpen(null)} />}
          </li>
        ))}
      </ul>
    </More>
  );
}

/** The same content can be part of several records, and it is gone from all of them. */
function EraseForm({ path, onClose }: { readonly path: string; onClose(): void }) {
  const words = text.file.erase;
  const uses = useResource(`${path}/uses`, USES).data ?? [];

  return (
    <Box tone="ask">
      <p>{words.warning}</p>
      {uses.length > 1 && (
        <p>
          {words.uses}:{' '}
          {uses.map(({ target, name }, index) => (
            <span key={`${target.kind}/${target.id}`}>
              {index > 0 && ', '}
              <TargetLink target={target} name={name} />
            </span>
          ))}
        </p>
      )}
      <ReasonForm label={text.approvals.why} action={words.action} onReason={(reason) => record('POST', `${path}/erasure`, proposed, { reason })} onClose={onClose} />
    </Box>
  );
}
