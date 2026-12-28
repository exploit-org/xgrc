/** Limits and patterns of the register module on the server. */
export const MAX_NAME_LENGTH = 200;
export const MAX_TEXT_LENGTH = 4_000;
export const MAX_DOCUMENT_LENGTH = 100_000;
export const MAX_POLICY_FILE_BYTES = 10 * 1024 * 1024;
export const TASK_INTERVALS = [1, 3, 6, 12] as const;
export const EMPTY_PLACE_PATTERN = /\[\[([^\]]*)\]\]/g;
/** The server wants to know why, because a second person will ask. */
export const REASON_REQUIRED = 'REASON_REQUIRED';
export const REVISION_OUTDATED = 'REVISION_OUTDATED';
export const DEFAULT_CURRENCY = 'USD';
