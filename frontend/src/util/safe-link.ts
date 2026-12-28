/** Whether a place is an address on the web. Anything else that a person wrote stays a plain text. */
export function isWebAddress(place: string): boolean {
  if (!URL.canParse(place)) return false;

  return ['https:', 'http:'].includes(new URL(place).protocol);
}
