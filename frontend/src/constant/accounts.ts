import type { Account } from '../model/api.gen.ts';
import type { IconName } from './icons.ts';

export type Provider = Account['provider'];

export const PROVIDER_ICONS: Readonly<Record<Provider, IconName>> = { KEYCLOAK: 'keycloak', ENTRA: 'microsoft', GOOGLE: 'google', AWS_IDENTITY_CENTER: 'amazon', GITHUB: 'github', GITLAB: 'gitlab', AWS: 'amazon', GOOGLE_CLOUD: 'google', ORACLE_CLOUD: 'oracle' };

/** People sign in through these, so a closed account there says that somebody left. */
export const SIGN_IN_PLACES: readonly Provider[] = ['GOOGLE', 'ENTRA', 'KEYCLOAK', 'AWS_IDENTITY_CENTER'];
