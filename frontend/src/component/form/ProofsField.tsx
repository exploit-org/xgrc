import type { ComponentChildren } from 'preact';
import type { EvidenceFile } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import type { Attached } from '../../util/proof.ts';
import { TextField } from './Fields.tsx';
import { FileField, Stored } from './FileField.tsx';

type ProofsFieldProps = {
  readonly label?: ComponentChildren;
  readonly value: Attached;
  readonly problem?: string;
  /** A place where the evidence stays, such as a ticket. A quick note has no field for it. */
  readonly links?: boolean;
  onChange(value: Attached): void;
};

/** Files, a link, or both. Another file can follow every file. */
export function ProofsField({ label, value, problem, links = true, onChange }: ProofsFieldProps) {
  const words = text.file;
  const { files, link } = value;
  const add = (file: EvidenceFile | null) => file && onChange({ ...value, files: [...files.filter(({ hash }) => hash !== file.hash), file] });

  return (
    <div class="proofs" data-filled={files.length > 0 || undefined}>
      <FileField label={label} value={null} problem={problem} invitation={files.length > 0 ? words.another : words.drop} onChange={add} />
      {files.map((file) => (
        <Stored key={file.hash} file={file} onRemove={() => onChange({ ...value, files: files.filter(({ hash }) => hash !== file.hash) })} />
      ))}
      {links && <TextField label={words.orLink} placeholder={text.task.whereHint} value={link} onChange={(next) => onChange({ ...value, link: next })} />}
    </div>
  );
}
