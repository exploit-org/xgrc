import { text } from '../../text/text.ts';

/** The only sign that the evidence is the word of an application about itself. */
export function Reported({ by: application }: { readonly by: boolean }) {
  return application ? <span class="reported">{text.sources.reported}</span> : null;
}
