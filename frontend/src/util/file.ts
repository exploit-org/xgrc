const KILOBYTE = 1024;
const MEGABYTE = KILOBYTE * KILOBYTE;
/** Browsers give every pasted picture this name. */
const PASTED_NAME = /^image\.\w+$/i;
/** Nobody can look for a password in these automatically. */
const UNREADABLE = /^(?:image\/|application\/pdf$)/;

export const ACCEPTED_FILES = '.pdf,.png,.jpg,.jpeg,.docx,.xlsx,.txt,.log,.csv,.json';
export const MAX_EVIDENCE_BYTES = 10 * MEGABYTE;

export function formatSize(bytes: number): string {
  if (bytes < KILOBYTE) return `${bytes} B`;

  return bytes < MEGABYTE ? `${Math.round(bytes / KILOBYTE)} KB` : `${(bytes / MEGABYTE).toFixed(1)} MB`;
}

export function isPicture({ type }: Pick<File, 'type'>): boolean {
  return type.startsWith('image/');
}

/** A person has to look at these before they leave the computer. */
export function needsLook({ type }: Pick<File, 'type'>): boolean {
  return UNREADABLE.test(type);
}

/** A pasted screenshot gets the moment as its name, so two of them differ. */
export function nameOf({ name, type }: Pick<File, 'name' | 'type'>, now: number): string {
  if (!PASTED_NAME.test(name)) return name;

  return `Screenshot ${new Date(now).toISOString().slice(0, 19).replace('T', ' ').replaceAll(':', '.')}.${type === 'image/jpeg' ? 'jpg' : 'png'}`;
}

/** The content as an address that the page may show. The policy of the page allows no other local pictures. */
export function readPicture(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener('load', () => resolve(String(reader.result)));
    reader.addEventListener('error', () => reject(reader.error));
    reader.readAsDataURL(file);
  });
}
