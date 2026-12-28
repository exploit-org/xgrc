import type { Framework } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { UseFramework } from './UseFramework.tsx';

/** One of the catalog that counts nowhere yet. */
export function AvailableFramework({ framework }: { readonly framework: Framework }) {
  const { name, version, requirements } = framework;

  return (
    <li>
      <span>
        {name} <span class="dim">{version}</span>
      </span>
      <span class="dim">{text.frameworks.requirements(requirements)}</span>
      <UseFramework framework={framework} />
    </li>
  );
}
