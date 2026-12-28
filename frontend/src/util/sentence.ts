/** Ends a text like a sentence. */
export function asSentence(words: string): string {
  return /[.!?]$/.test(words) ? words : `${words}.`;
}

const LONGEST = 160;

/** A list of many names is no sentence that somebody reads. It ends behind a whole word. */
export function shortened(content: string): string {
  return content.length <= LONGEST ? content : `${content.slice(0, LONGEST).replace(/[\s,;]+\S*$/, '')}…`;
}
