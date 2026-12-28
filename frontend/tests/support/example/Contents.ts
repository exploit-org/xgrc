import type { Erasure, EvidenceFile, PrivateText, Proof, ProofInput } from '../../../src/model/api.gen.ts';
import { snapshotOf } from './Book.ts';
import { sha256 } from './ledger.ts';
import { Rejection, requireRule } from './rejection.ts';

const MEGABYTE = 1024 * 1024;
const LARGEST = 10 * MEGABYTE;
const MOST_UNUSED = 20;
/** A few of the forms that the server knows. */
const SECRET = /AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{36}/;
const PRINTABLE = /^[^\0-\x08\x0e-\x1f\ufffd]*$/;
const TYPES: readonly (readonly [string, string])[] = [
  ['%PDF-', 'application/pdf'],
  ['\x89PNG', 'image/png'],
  ['\xff\xd8\xff', 'image/jpeg'],
  ['PK\x03\x04', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
];

type StoredFile = { readonly name: string; readonly mediaType: string; readonly content: Buffer };

/** Files and texts of people. What is erased leaves only its hash, everywhere at once. */
export class Contents {
  readonly erased = new Map<string, Erasure>();
  private readonly files = new Map<string, StoredFile>();
  private readonly words = new Map<string, string>();
  /** Files that no record uses yet. */
  private readonly unused = new Set<string>();

  snapshot(): () => void {
    return snapshotOf(this.erased);
  }

  store(name: string, content: Buffer): EvidenceFile {
    const hash = sha256(content);
    const start = content.subarray(0, 8).toString('latin1');
    const known = TYPES.find(([mark]) => start.startsWith(mark))?.[1];
    const words = content.toString('utf8');

    if (content.length > LARGEST) throw new Rejection(413, 'FILE_TOO_LARGE', 'At most 10 MB');
    if (this.erased.has(hash)) throw new Rejection(409, 'CONTENT_ERASED', 'It was erased and cannot come back');
    if (!known && !PRINTABLE.test(words)) throw new Rejection(400, 'FILE_TYPE_REFUSED', 'Not a type that is accepted');
    if (this.unused.size >= MOST_UNUSED) throw new Rejection(409, 'TOO_MANY_UNUSED_FILES', 'Too many files that nothing uses');

    const line = known ? 0 : words.split('\n').findIndex((text) => SECRET.test(text)) + 1;

    if (line > 0) throw new Rejection(400, 'FILE_HAS_SECRET', 'The file has a key', line);

    this.files.set(hash, { name, mediaType: known ?? 'text/plain', content });
    this.unused.add(hash);

    return this.file(hash);
  }

  file(hash: string): EvidenceFile {
    const { name, mediaType, content } = this.find(hash);
    const erased = this.erased.get(hash) ?? null;

    return { hash, name: erased ? null : name, mediaType, size: content.length, erased };
  }

  open(hash: string): { readonly name: string; readonly content: Buffer } {
    if (this.erased.has(hash)) throw new Rejection(410, 'FILE_ERASED', 'It was erased');

    return this.find(hash);
  }

  /** What a person calls it: the name of the file, or the beginning of the text. */
  nameOf(id: string): string {
    return this.files.get(id)?.name ?? this.words.get(id)?.slice(0, 60) ?? id;
  }

  text(words: string): PrivateText;
  text(words: string | null): PrivateText | null;
  text(words: string | null): PrivateText | null {
    if (words === null) return null;

    const digest = sha256(`text/${words}`);
    const erased = this.erased.get(digest) ?? null;

    this.words.set(digest, words);

    return { digest, text: erased ? null : words, erased };
  }

  proof({ location, fileHash }: ProofInput): Proof {
    return { location, file: fileHash === null ? null : this.file(fileHash) };
  }

  /** Each is one place or one file that is really there. */
  use(proofs: readonly ProofInput[]) {
    for (const { location, fileHash } of proofs) {
      requireRule((location === null) !== (fileHash === null), 'A proof is a place or a file');
      this.keep(fileHash);
    }
  }

  /** A record uses the file from now on. */
  keep(hash: string | null) {
    if (hash === null) return;

    this.find(hash);
    this.unused.delete(hash);
  }

  private find(hash: string): StoredFile {
    const file = this.files.get(hash);

    if (!file) throw new Rejection(404, 'FILE_NOT_FOUND', 'There is no such file');

    return file;
  }
}
