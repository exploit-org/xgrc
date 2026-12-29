import type { Account } from '../model/api.gen.ts';
import type { IconName } from './icons.ts';

/** The kind of the source, and the product behind a slash when there are several of one kind. */
export type Provider = Account['provider'];

const ICONS: Readonly<Record<string, IconName>> = { 'directory/keycloak': 'keycloak', 'directory/entra': 'microsoft', 'directory/google': 'google', 'directory/aws': 'amazon', github: 'github', gitlab: 'gitlab', aws: 'amazon', gcp: 'google', oci: 'oracle' };
/** For a product without a picture, such as an application of the company. */
const OTHER: IconName = 'machine';
/** People sign in through a company directory, so a closed account there says that somebody left. */
const DIRECTORY = 'directory';

export function iconOfProvider(provider: Provider): IconName {
  return ICONS[provider] ?? OTHER;
}

export function isSignInPlace(provider: Provider): boolean {
  return provider.split('/')[0] === DIRECTORY;
}
