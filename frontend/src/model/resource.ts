import type { RequestFailure } from './failure.ts';

export type ResourceState<T> = {
  /** The last answer. It can stay here while a newer request fails. */
  readonly data: T | null;
  readonly failure: RequestFailure | null;
  readonly slow: boolean;
  reload(): void;
};
