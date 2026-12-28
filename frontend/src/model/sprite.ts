/** Rows of single-letter pixels. A dot is empty, every other letter has a color in `ink`. */
export type Sprite = { readonly rows: readonly string[]; readonly ink: Readonly<Record<string, string>> };
