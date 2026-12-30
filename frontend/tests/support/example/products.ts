/** What the catalog of the server calls each product and each kind of source. */
const PRODUCTS: Readonly<Record<string, string>> = {
  'directory/google': 'Google',
  'directory/entra': 'Microsoft Entra',
  'directory/keycloak': 'Keycloak',
  'directory/aws': 'AWS IAM Identity Center',
  'devices/fleet': 'Fleet',
  'devices/intune': 'Microsoft Intune',
  'devices/jamf': 'Jamf Pro',
  directory: 'Company sign-in',
  devices: 'Device management',
  aws: 'AWS',
  azure: 'Azure',
  gcp: 'Google Cloud',
  oci: 'Oracle Cloud',
  github: 'GitHub',
  gitlab: 'GitLab',
  linux: 'Linux',
  crm: 'Customer CRM'
};

/** @param provider the kind, and the product behind a slash when there are several */
export function productOf(provider: string): string {
  return PRODUCTS[provider] ?? provider;
}

/** The parts of a scope, as the server sends them. */
export function partsOfScope(kind: string, scope: string): { readonly name: string; readonly product: string; readonly place: string } {
  const [place = scope, end = ''] = scope.split('/');
  const product = PRODUCTS[`${kind}/${end}`];

  return { name: scope, product: product ?? productOf(kind), place: product || kind === 'aws' ? place : scope };
}
