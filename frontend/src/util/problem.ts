type Explanations = {
  readonly refused: string;
  readonly busy: string;
  readonly failed: string;
  readonly unreachable: string;
  other(code: string): string;
  readonly codes: Readonly<Record<string, string>>;
  /** For a mistake in a field with a name. */
  readonly fields: Readonly<Record<string, (field: string) => string>>;
};

/** One word that begins with a capital is a code of a collector or of a provider, and regions can follow it. A sentence has more words. */
const CODE = /^([A-Z][\w.]*)(?: in ([\w-]+(?:, [\w-]+)*))?$/;
/** A gap that has its own cause, such as `TAGS_NOT_READ: AccessDenied`. */
const WITH_CAUSE = /^([A-Z][A-Z_]+): ([A-Z][\w.]*)$/;
/** What is wrong with which field of an application, such as `FIELD_MISSING owner`. A question mark stands for a name that is none. */
const WITH_FIELD = /^([A-Z]+(?:_[A-Z]+)+) ([A-Za-z]\w*|\?)$/;
/** Before the code, when a check has nothing to look at. */
const PARTLY = /^The source did not return the full answer: /;
const NOT_READ = /^(.*?)( \(not read: \d+\))?$/;

const REFUSED = /^(?:HTTP_40[13]|NotAuthorizedOrNotFound|IAM_PERMISSION_DENIED|Authorization(?:Failed|_RequestDenied)|Forbidden|AccessDenied(?:Exception)?|Unauthorized(?:Operation|Exception)?)$/;
const BUSY = /^(?:HTTP_429|TOO_MANY_REQUESTS|TooManyRequests(?:Exception)?|RequestLimitExceeded|SlowDown|Throttl\w+)$/;
const FAILED = /^(?:HTTP_5\d\d|Internal(?:Error|Failure|ServerError|ServerException)|ServiceUnavailable(?:Exception)?)$/;
const UNREACHABLE = /^(?:Sdk|Api|Http|Connect|Socket|UnknownHost|SSL|IO)\w*Exception$/;

/** A collector says why it could not read everything with codes. Nobody has to know them, so each becomes a sentence with the next step. */
export function explainProblem(problem: string, words: Explanations): string {
  const [, reasons = problem, count = ''] = NOT_READ.exec(problem) ?? [];

  return reasons.split('; ').map((reason) => explainReason(reason, words)).join('. ') + count;
}

function explainReason(text: string, words: Explanations): string {
  const reason = text.replace(PARTLY, '');
  const [, gap, cause] = WITH_CAUSE.exec(reason) ?? [];

  if (gap && cause) return words.codes[gap] ?? explainCode(cause, words);

  const [, wrong, field] = WITH_FIELD.exec(reason) ?? [];

  if (wrong && field) return field === '?' ? explainCode(wrong, words) : (words.fields[wrong]?.(field) ?? `${explainCode(wrong, words)} (${field})`);

  const [, code, regions] = CODE.exec(reason) ?? [];

  if (!code) return reason;

  return regions ? `${explainCode(code, words)} (${regions})` : explainCode(code, words);
}

function explainCode(code: string, words: Explanations): string {
  if (REFUSED.test(code)) return words.refused;
  if (BUSY.test(code)) return words.busy;
  if (FAILED.test(code)) return words.failed;

  return words.codes[code] ?? (UNREACHABLE.test(code) ? words.unreachable : words.other(code));
}

type Gap = { readonly title: string | null; readonly scope: string | null; readonly problem: string; readonly expected: string | null };

/** Nobody has approved usable rules of the application, so nobody reads any of its lists. */
export function isWithoutRules({ gaps }: { readonly gaps: readonly { readonly title: string | null }[] }): boolean {
  return gaps.some(({ title }) => title === null);
}

/** Which list is not read, where, why, and what its field has to be when somebody can correct it. */
export function explainGap({ title, scope, problem, expected }: Gap, words: Explanations & { mustBe(expected: string): string }, placeOf: (scope: string) => string): string {
  const reason = explainProblem(problem, words);

  if (title === null) return reason;

  return [`${title}${scope === null ? '' : ` (${placeOf(scope)})`}: ${reason}`, expected && words.mustBe(expected)].filter(Boolean).join('. ');
}
