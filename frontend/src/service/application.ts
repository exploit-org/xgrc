import type { Schema } from '../util/schema.ts';
import { RequestFailure } from '../model/failure.ts';
import { ApiClient, Proposed } from './ApiClient.ts';
import { DraftStore } from './DraftStore.ts';
import { ResourceCache } from './ResourceCache.ts';
import { SignIn } from './SignIn.ts';

/** Looks up the storage on each call, because the services are created before a window exists in tests. */
const tabStorage = {
  getItem: (key: string) => window.sessionStorage.getItem(key),
  setItem: (key: string, value: string) => window.sessionStorage.setItem(key, value),
  removeItem: (key: string) => window.sessionStorage.removeItem(key)
};

export const signIn = new SignIn({
  storage: tabStorage,
  // Without the fragment, because a change of the fragment alone does not load the page again.
  address: () => window.location.pathname + window.location.search,
  open: (path) => window.location.assign(path),
  now: () => Date.now()
});

let close: () => void = () => {};

/** The access can end while somebody works. Then any request learns it first. */
export function onAccessEnded(listener: typeof close) {
  close = listener;
}

export const api = new ApiClient(
  (input, init) => window.fetch(input, init),
  () => signIn.start(),
  () => close()
);

export const cache = new ResourceCache();
export const drafts = new DraftStore(tabStorage);

let announce: (proposalId: string) => void = () => {};

export function onProposed(listener: typeof announce) {
  announce = listener;
}

/**
 * Records something on the server and refreshes every open page. The answer is null when a second person has to confirm
 * it first. The interface says so by itself, so a caller only leaves out what needs the new state.
 */
export async function record<T>(method: 'POST' | 'PUT', path: string, schema: Schema<T>, body: unknown): Promise<T | null> {
  const answer = await api.change(method, path, schema, body);

  cache.changed();

  if (!(answer instanceof Proposed)) return answer;

  announce(answer.id);

  return null;
}

/** For what one person always may do, such as a draft or a person. */
export async function recordAtOnce<T>(method: 'POST' | 'PUT', path: string, schema: Schema<T>, body: unknown): Promise<T> {
  const answer = await record(method, path, schema, body);

  if (answer === null) throw new RequestFailure('unreadable');

  return answer;
}

export async function remove(path: string): Promise<void> {
  await api.remove(path);
  cache.changed();
}

const asked = new Set<string>();

/** Reads something before anybody needs it. A failure stays silent, because the page asks again when it opens. */
export function prefetch<T>(path: string, schema: Schema<T>) {
  if (asked.has(path) || cache.get(path) !== null) return;

  asked.add(path);

  api
    .read(path, schema)
    .then((value) => cache.set(path, value))
    .catch(() => {})
    .finally(() => asked.delete(path));
}
