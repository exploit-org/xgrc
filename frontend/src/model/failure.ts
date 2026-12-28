export type FailureKind =
  | 'signedOut'
  | 'forbidden'
  | 'notFound'
  | 'rejected'
  | 'conflict'
  | 'busy'
  | 'offline'
  | 'timeout'
  | 'unreadable'
  | 'server';

/** What went wrong with a request. `details` is text from the server for the person to read. */
export class RequestFailure extends Error {
  readonly kind: FailureKind;
  readonly details: string;
  /** The code of the server, for the few failures that a page answers in its own way. */
  readonly code: string;

  /** The line of a file that the server refuses, because it has a key or a password. */
  readonly line: number | null;

  constructor(kind: FailureKind, details = '', cause?: unknown, code = '', line: number | null = null) {
    super(details || kind, { cause });
    this.name = 'RequestFailure';
    this.kind = kind;
    this.details = details;
    this.code = code;
    this.line = line;
  }
}
