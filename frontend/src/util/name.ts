/** The last colon or slash that has a name right behind it. */
const PREFIX = /^.*[/:](?=[^\s/:])/;
/** Such as a realm of Keycloak or an organization on another GitHub server. The port at the end is no name. */
const SERVER_WITH_PORT = /@[^/@]*:\d+$/;

/** Cloud names carry a long prefix, such as an ARN or an organization. People know only the last part. */
export function shortName(name: string): string {
  return SERVER_WITH_PORT.test(name) ? name : name.replace(PREFIX, '');
}
