import type { RequirementReference } from '../../model/api.gen.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from '../common/Link.tsx';

/** Numbers of requirements with links, one line for each framework. Only the people who run security see them. */
export function RequirementLinks({ items }: { readonly items: readonly Pick<RequirementReference, 'frameworkId' | 'frameworkName' | 'requirementId'>[] }) {
  return (
    <ul class="plain requirement-links">
      {[...Map.groupBy(items, ({ frameworkId }) => frameworkId)].map(([frameworkId, own]) => (
        <li key={frameworkId}>
          <span class="dim">{own[0]!.frameworkName}</span>{' '}
          {own.map(({ requirementId }, index) => (
            <span key={requirementId}>
              {index > 0 && ', '}
              <Link to={pathOf('requirements', { id: frameworkId, part: requirementId })} label={`${own[0]!.frameworkName} ${requirementId}`}>
                {requirementId}
              </Link>
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}
