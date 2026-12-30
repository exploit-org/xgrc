import type { IncomingMessage, ServerResponse } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { REQUEST_HEADER, REQUEST_HEADER_VALUE, SIGN_OUT_PATH } from '../../../src/constant/api.ts';
import { ExampleApi, SCENARIOS, type ExampleResponse, type Scenario } from './ExampleApi.ts';
import { guideAt } from './guides.ts';
import type { PersonId } from './people.ts';

type View = { readonly api: ExampleApi; readonly person: PersonId };

const VIEW_COOKIE = 'example-view';
const API_PREFIX = '/v1/';
const VIEW_PREFIX = '/example/';
const LOSE_SESSION = 'lost-session';
const MAX_BODY_BYTES = 11 * 1024 * 1024;
const SLOW_ANSWER_MS = 8_000;

/**
 * Serves the example instead of a real server. The company is shared, so one person can approve what another one
 * wrote. `/example/<view>` changes who looks at it.
 */
export function exampleMiddleware(name = 'company') {
  const scenario = SCENARIOS.find((value) => value === name);

  if (!scenario) throw new Error(`XGRC_EXAMPLE must be one of: ${SCENARIOS.join(', ')}`);

  const company = new ExampleApi(scenario);
  let empty = new ExampleApi('empty');
  let start = scenario === 'start' ? company : new ExampleApi('start');
  let quiet: ExampleApi | null = null;
  let large: ExampleApi | null = null;
  const views = (): Readonly<Record<string, View>> => ({
    dana: { api: company, person: 'dana' },
    mira: { api: company, person: 'mira' },
    theo: { api: company, person: 'theo' },
    anna: { api: company, person: 'anna' },
    sofia: { api: company, person: 'sofia' },
    kaan: { api: company, person: 'kaan' },
    oskar: { api: company, person: 'oskar' },
    jonas: { api: company, person: 'jonas' },
    lena: { api: company, person: 'lena' },
    empty: { api: empty, person: 'dana' },
    start: { api: start, person: 'dana' },
    leads: { api: start, person: 'dana' },
    started: { api: start, person: 'theo' },
    decides: { api: start, person: 'anna' },
    quiet: { api: (quiet ??= new ExampleApi('quiet')), person: 'dana' },
    large: { api: (large ??= new ExampleApi('large')), person: 'dana' }
  });

  return async (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const url = request.url ?? '/';
    const wanted = url.startsWith(VIEW_PREFIX) ? url.slice(VIEW_PREFIX.length) : null;

    if (url === SIGN_OUT_PATH) return open(response, 'dana');
    if (wanted === LOSE_SESSION) return company.loseSession(), end(response, 204);
    if (wanted !== null && wanted in views()) {
      // Both begin again each time.
      if (wanted === 'empty') empty = new ExampleApi('empty');
      if (wanted === 'start') start = new ExampleApi('start');

      return open(response, wanted);
    }

    const { api, person } = views()[viewOf(request)] ?? views()['dana']!;

    if (!url.startsWith(API_PREFIX)) {
      // The real server leads a page without a session through the sign-in and back.
      if (request.headers['sec-fetch-dest'] === 'document') api.renewSession();

      const guide = await guideAt(url);

      if (guide === null) return next();

      response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      response.end(guide);

      return;
    }

    if (scenario === 'slow') await delay(SLOW_ANSWER_MS);

    write(response, await answer(api, person, request));
  };
}

function viewOf(request: IncomingMessage): string {
  return new RegExp(`(?:^|; )${VIEW_COOKIE}=([a-z]+)`).exec(request.headers.cookie ?? '')?.[1] ?? 'dana';
}

function open(response: ServerResponse, view: string) {
  response.setHeader('Set-Cookie', `${VIEW_COOKIE}=${view}; Path=/; HttpOnly; SameSite=Strict`);
  response.setHeader('Location', '/');
  end(response, 302);
}

function end(response: ServerResponse, status: number) {
  response.statusCode = status;
  response.end();
}

async function answer(api: ExampleApi, person: PersonId, request: IncomingMessage): Promise<ExampleResponse> {
  const url = new URL(request.url!, 'http://localhost');
  const method = request.method ?? 'GET';

  if (method !== 'GET' && request.headers[REQUEST_HEADER.toLowerCase()] !== REQUEST_HEADER_VALUE)
    return { status: 403, body: { code: 'REQUEST_HEADER_REQUIRED', details: `Send ${REQUEST_HEADER}.` } };

  try {
    const body = await readBody(request);

    return api.request(method, url.pathname, url.searchParams, body, person);
  } catch {
    return { status: 400, body: { code: 'REQUEST_INVALID', details: 'The request is not valid.' } };
  }
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;

    if (size > MAX_BODY_BYTES) throw new Error('The request body is too large.');

    chunks.push(chunk);
  }

  if (size === 0) return undefined;

  const content = Buffer.concat(chunks);

  return request.headers['content-type'] === 'application/json' ? JSON.parse(content.toString('utf8')) : content;
}

function write(response: ServerResponse, { status, body, fileName }: ExampleResponse) {
  const binary = Buffer.isBuffer(body);

  if (status === 204) return end(response, status);
  if (fileName) response.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`);

  response.statusCode = status;
  response.setHeader('Content-Type', binary ? 'application/octet-stream' : 'application/json');
  response.setHeader('Cache-Control', 'no-store');
  response.end(binary ? body : JSON.stringify(body));
}

export type { Scenario };
