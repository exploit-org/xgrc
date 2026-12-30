import {
  REQUEST_HEADER,
  REQUEST_HEADER_VALUE,
  REQUEST_TIMEOUT_MS,
  TRANSFER_TIMEOUT_MS
} from '../constant/api.ts';
import { error as apiError, proposed } from '../model/api.gen.ts';
import { RequestFailure, type FailureKind } from '../model/failure.ts';
import { sendFile, type UploadProgress } from './upload.ts';
import { SchemaError, type Schema } from '../util/schema.ts';

type ChangeMethod = 'POST' | 'PUT' | 'DELETE';
type Fetch = (input: string, init: RequestInit) => Promise<Response>;

const WAITS_FOR_SECOND_PERSON = 202;
/** The company recorded that the person left. Nothing opens any more, also when the sign-in still works. */
const ACCESS_ENDED = 'ACCESS_ENDED';
const FAILURE_BY_STATUS: Readonly<Record<number, FailureKind>> = {
  400: 'rejected',
  401: 'signedOut',
  403: 'forbidden',
  404: 'notFound',
  409: 'conflict',
  413: 'rejected',
  429: 'busy',
  503: 'busy'
};

/** Nothing has changed yet. A second person has to confirm it first. */
export class Proposed {
  readonly id: string;

  constructor(id: string) {
    this.id = id;
  }
}

export class ApiClient {
  private readonly send: Fetch;
  private readonly onSignedOut: () => void;
  private readonly onAccessEnded: () => void;
  private readonly transfer: typeof sendFile;

  constructor(send: Fetch, onSignedOut: () => void, onAccessEnded: () => void, transfer: typeof sendFile = sendFile) {
    this.send = send;
    this.onAccessEnded = onAccessEnded;
    this.transfer = transfer;
    this.onSignedOut = onSignedOut;
  }

  async read<T>(path: string, schema: Schema<T>, signal?: AbortSignal): Promise<T> {
    const response = await this.request(path, { method: 'GET' }, REQUEST_TIMEOUT_MS, signal);

    return decode(response, schema);
  }

  async change<T>(method: ChangeMethod, path: string, schema: Schema<T>, body?: unknown): Promise<T | Proposed> {
    const response = await this.sendChange(method, path, body);

    if (response.status !== WAITS_FOR_SECOND_PERSON) return decode(response, schema);

    return new Proposed((await decode(response, proposed)).proposal);
  }

  /** Something that has no answer. */
  async tell(path: string): Promise<void> {
    await this.sendChange('POST', path);
  }

  async remove(path: string): Promise<void> {
    await this.sendChange('DELETE', path);
  }

  async download(path: string, signal?: AbortSignal): Promise<Blob> {
    const response = await this.request(path, { method: 'GET' }, TRANSFER_TIMEOUT_MS, signal);

    return readBody(() => response.blob());
  }

  /**
   * Sends the content of a file as it is. The server finds out the type by itself.
   *
   * @param onProgress for a file that is worth a progress bar
   */
  async upload<T>(path: string, schema: Schema<T>, file: Blob, onProgress?: UploadProgress): Promise<T> {
    const headers = { [REQUEST_HEADER]: REQUEST_HEADER_VALUE, 'Content-Type': 'application/octet-stream' };
    const response = onProgress ? await this.accepted(await this.sendFile(path, headers, file, onProgress)) : await this.request(path, { method: 'POST', headers, body: file }, TRANSFER_TIMEOUT_MS);

    return decode(response, schema);
  }

  private async sendFile(path: string, headers: Readonly<Record<string, string>>, file: Blob, onProgress: UploadProgress): Promise<Response> {
    try {
      return await this.transfer(path, { Accept: 'application/json', ...headers }, file, onProgress, TRANSFER_TIMEOUT_MS);
    } catch (cause) {
      throw new RequestFailure(cause instanceof DOMException && cause.name === 'TimeoutError' ? 'timeout' : 'offline', '', cause);
    }
  }

  private async sendChange(method: ChangeMethod, path: string, body?: unknown): Promise<Response> {
    const headers: Record<string, string> = { [REQUEST_HEADER]: REQUEST_HEADER_VALUE };

    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const init = { method, headers, body: body === undefined ? undefined : JSON.stringify(body) };

    return this.request(path, init, REQUEST_TIMEOUT_MS);
  }

  private async request(path: string, init: RequestInit, timeout: number, signal?: AbortSignal): Promise<Response> {
    const deadline = AbortSignal.timeout(timeout);

    return this.accepted(await this.fetchWithin(path, init, deadline, signal));
  }

  /** The answer itself, or a failure with the words of the server. */
  private async accepted(response: Response): Promise<Response> {
    if (response.ok) return response;

    const kind = failureKind(response);

    if (kind === 'signedOut') this.onSignedOut();

    const { details, code, line = null } = await readError(response);

    if (code === ACCESS_ENDED) this.onAccessEnded();

    throw new RequestFailure(kind, details, undefined, code, line);
  }

  private async fetchWithin(path: string, init: RequestInit, deadline: AbortSignal, signal?: AbortSignal) {
    try {
      return await this.send(path, {
        ...init,
        headers: { Accept: 'application/json', ...init.headers },
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'manual',
        signal: signal ? AbortSignal.any([signal, deadline]) : deadline
      });
    } catch (cause) {
      if (signal?.aborted) throw cause;

      throw new RequestFailure(deadline.aborted ? 'timeout' : 'offline', '', cause);
    }
  }
}

/** A redirect from the API leads to the identity provider, so it means the same as 401. */
function failureKind(response: Response): FailureKind {
  if (response.type === 'opaqueredirect') return 'signedOut';

  return FAILURE_BY_STATUS[response.status] ?? 'server';
}

async function decode<T>(response: Response, schema: Schema<T>): Promise<T> {
  return readBody(async () => schema.decode(await response.json()));
}

async function readBody<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (cause) {
    throw new RequestFailure(bodyFailureKind(cause), '', cause);
  }
}

function bodyFailureKind(cause: unknown): FailureKind {
  if (cause instanceof SchemaError || cause instanceof SyntaxError) return 'unreadable';

  return cause instanceof Error && cause.name === 'TimeoutError' ? 'timeout' : 'offline';
}

/** The error page of a proxy has no details that a person could use. */
async function readError(response: Response): Promise<{ readonly details: string; readonly code: string; readonly line?: number }> {
  try {
    return apiError.decode(await response.json());
  } catch {
    return { details: '', code: '' };
  }
}
