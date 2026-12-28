/** An answer of the server that is not a success. */
export class Rejection extends Error {
  readonly status: number;
  readonly code: string;
  /** Of a file with a key. */
  readonly line: number | undefined;

  constructor(status: number, code: string, details: string, line?: number) {
    super(details);
    this.line = line;
    this.status = status;
    this.code = code;
  }
}

/** A broken rule of the register module. */
export function requireRule(holds: boolean, message: string) {
  if (!holds) throw new Rejection(400, 'REGISTER_RULE_BROKEN', message);
}
