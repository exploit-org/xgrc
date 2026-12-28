import { API } from '../../constant/api.ts';
import { vendorSuggestion, type VendorSuggestion } from '../../model/api.gen.ts';
import { remove } from '../../service/application.ts';
import { say } from '../../service/toast.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { Icon } from '../common/Icon.tsx';
import { Link } from '../common/Link.tsx';
import { Section } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';

const SUGGESTIONS = array(vendorSuggestion);

/** Companies that a source has seen at work. They are quiet, because the list above is what counts. */
export function VendorSuggestions() {
  const words = text.vendors.suggestions;
  const suggestions = useResource(API.vendorSuggestions, SUGGESTIONS).data ?? [];

  if (suggestions.length === 0) return null;

  return (
    <Section title={words.title}>
      <ul class="plain suggestions">
        {suggestions.map((suggestion) => (
          <Suggested key={suggestion.id} suggestion={suggestion} />
        ))}
      </ul>
    </Section>
  );
}

function Suggested({ suggestion: { id, name, reason, canChange } }: { readonly suggestion: VendorSuggestion }) {
  const words = text.vendors.suggestions;
  const lead = useLead();
  const action = useAction();
  const ignore = () =>
    action.run(async () => {
      await remove(itemPath(API.vendorSuggestions, id));
      say(words.kept);
    });

  return (
    <li>
      <Icon name="vendor" />
      <span>
        {name}
        <span class="dim">{[', ', reason, canChange && `, ${words.canChange}`].filter(Boolean).join('')}</span>
      </span>
      {lead && (
        <>
          <Link class="button small" to={pathOf('new', { id: 'vendor', query: id })}>
            {words.add}
            <span class="visually-hidden"> {name}</span>
          </Link>
          <button type="button" class="link quiet" disabled={action.busy} onClick={() => void ignore()}>
            {words.no}
            <span class="visually-hidden"> {name}</span>
          </button>
        </>
      )}
      <FormFailure failure={action.failure} />
    </li>
  );
}
