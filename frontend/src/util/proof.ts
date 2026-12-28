import type { EvidenceFile, ProofInput } from '../model/api.gen.ts';

/** What a person has attached so far. */
export type Attached = { readonly files: readonly EvidenceFile[]; readonly link: string };

export const NOTHING_ATTACHED: Attached = { files: [], link: '' };

export function hasProof({ files, link }: Attached): boolean {
  return files.length > 0 || link.trim() !== '';
}

/** Every proof is one file or one place, and never both. */
export function toProofs({ files, link }: Attached): readonly ProofInput[] {
  const place = link.trim();

  return [...files.map(({ hash }) => ({ location: null, fileHash: hash })), ...(place === '' ? [] : [{ location: place, fileHash: null }])];
}
