import { RequestFailure } from '../model/failure.ts';
import { text } from '../text/text.ts';

/** What the page can show for anything that was thrown. */
export function toFailure(cause: unknown): RequestFailure {
  return cause instanceof RequestFailure ? cause : new RequestFailure('server', '', cause);
}

/** Words for a code of the API. What the server writes itself stands in for a code that has none. */
export function explainFailure(code: string, details: string | null): string {
  const { codes, fallbacks, kept } = text.failure;

  return codes[code] ?? (details || fallbacks[code] || kept);
}
