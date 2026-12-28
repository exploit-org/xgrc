import type { PolicyText } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { changedWords, changesBetween } from '../../util/policy-changes.ts';
import { RuleText } from '../common/RuleText.tsx';

/** Every sentence that differs, so somebody who approves reads only what is new. */
export function PolicyChanges({ before, after, summary }: { readonly before: PolicyText; readonly after: PolicyText; readonly summary: string }) {
  const { places } = text.policies;

  return (
    <div class="changes">
      {summary && <p class="dim">{summary}</p>}
      {changesBetween(before, after).map(({ where, before: old, after: next }, index) => (
        <article key={index} class="rule">
          <span class="rule-id">{places[where] ?? where}</span>
          <p>
            <Words before={old ?? ''} after={next ?? ''} />
          </p>
        </article>
      ))}
    </div>
  );
}

/** Only the changed words have a color, so a small change in a long rule is easy to see. */
function Words({ before, after }: { readonly before: string; readonly after: string }) {
  const { start, removed, added, end } = changedWords(before, after);

  return (
    <span>
      <RuleText source={start} />{' '}
      {removed && (
        <del>
          <RuleText source={removed} />
        </del>
      )}{' '}
      {added && (
        <ins>
          <RuleText source={added} />
        </ins>
      )}{' '}
      <RuleText source={end} />
    </span>
  );
}
