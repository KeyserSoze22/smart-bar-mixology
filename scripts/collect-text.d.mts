// Types for collect-text.mjs, which tests/unit/language.test.ts uses.
export function collect(root?: string): Map<string, string>;
export function missing(words: Record<string, string>, names: Iterable<string>, root?: string): [string, string][];
