import { API } from '../../constant/api.ts';
import type { Erasure, EvidenceFile, PrivateText, Proof } from '../../model/api.gen.ts';
import { api } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { saveFile } from '../../util/download.ts';
import { formatSize } from '../../util/file.ts';
import { itemPath } from '../../util/path.ts';
import { isWebAddress } from '../../util/safe-link.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { FormFailure } from '../form/Form.tsx';
import { Icon } from './Icon.tsx';

/** What a person wrote, or when and why it was deleted. */
export function Written({ content }: { readonly content: PrivateText }) {
  if (content.erased) return <Erased erased={content.erased} />;

  return <span class="written">{content.text}</span>;
}

function Erased({ erased }: { readonly erased: Erasure }) {
  return <span class="erased">{erasedWords(erased)}</span>;
}

/** Also for a title, which is only a text. */
export function wordsOf({ text: written, erased }: PrivateText): string {
  return erased ? erasedWords(erased) : (written ?? '');
}

function erasedWords({ at, cause, months }: Erasure): string {
  const words = text.file.erased;

  return cause === 'RETENTION' && months !== null ? words.kept(formatDay(at), months) : words.requested(formatDay(at));
}

/** Files and places next to a result, a note or a document. */
export function Proofs({ proofs }: { readonly proofs: readonly Proof[] }) {
  if (proofs.length === 0) return null;

  return (
    <ul class="proof-list">
      {proofs.map(({ location, file }) => (
        <li key={file?.hash ?? location}>
          {file && <StoredFile file={file} />}
          {location && <Place location={location} />}
        </li>
      ))}
    </ul>
  );
}

export function Place({ location }: { readonly location: string }) {
  if (!isWebAddress(location)) return <span class="dim">{location}</span>;

  return (
    <a class="link" href={location} target="_blank" rel="noopener noreferrer">
      {location}
    </a>
  );
}

/** Always a download. The browser never opens a file of somebody else on this address. */
export function StoredFile({ file: { hash, name, size, erased } }: { readonly file: EvidenceFile }) {
  const { busy, failure, run } = useAction();
  const shown = name ?? hash.slice(0, 12);

  if (erased) return <Erased erased={erased} />;

  const download = () => run(async () => saveFile(await api.download(itemPath(API.evidenceFiles, hash)), shown));

  return (
    <>
      <button type="button" class="file-link" disabled={busy} aria-label={text.file.download(shown)} onClick={() => void download()}>
        <Icon name="files" />
        <span class="link">{shown}</span> <span class="dim">{formatSize(size)}</span>
      </button>
      <FormFailure failure={failure} />
    </>
  );
}
