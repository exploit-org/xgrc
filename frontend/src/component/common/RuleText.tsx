import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { text } from '../../text/text.ts';
import { splitReferences } from '../../util/references.ts';
import { Link } from './Link.tsx';

type KnownPolicy = { readonly title: string; readonly to: string };

/** Finds the policy of a reference. Null when the person who reads cannot open it. */
export type FindPolicy = (policyId: string, rule: string) => KnownPolicy | null;

export const ReferenceContext = createContext<FindPolicy>(() => null);

/** The words of a rule. A reference to another rule becomes a link with its number and the name of its policy. */
export function RuleText({ source }: { readonly source: string }) {
  const find = useContext(ReferenceContext);

  return (
    <>
      {splitReferences(source).map((part, index) => {
        if ('text' in part) return part.text;

        const known = find(part.policyId, part.rule);

        if (!known) return text.policies.reference(part.rule, text.policies.anotherPolicy);

        return (
          <Link key={index} class="link" to={known.to}>
            {text.policies.reference(part.rule, known.title)}
          </Link>
        );
      })}
    </>
  );
}
