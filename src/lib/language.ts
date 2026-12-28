// ============================================================================
// LANGUAGES
// The app is written in English. In another language every text is looked up right before
// it is drawn, with the English as the key (src/languages/<code>.json). What has no
// translation simply stays English, so nothing can go missing.
//
// Nothing here runs in English: `words` is null, and texts pass straight through.
//
// Workflow of t()
//   1. the whole text, also when only its first letter differs
//   2. a text with places: "{0} more drinks ready"
//   3. sentence by sentence, or thing by thing in a list
// ============================================================================
import { cloneElement, isValidElement } from 'react';

export const LANGUAGES = { en: 'English', es: 'Español' } as const;
export type Language = keyof typeof LANGUAGES;
/** Each is fetched only when it is chosen. */
const FILES: Record<Exclude<Language, 'en'>, () => Promise<{ default: Record<string, string> }>> = {
  es: () => import('../languages/es.json') as Promise<{ default: Record<string, string> }>,
};

/** A text with places, ready to compare. */
interface Pattern {
  test: RegExp;
  into: string;
  /** Its longest fixed part, for ruling it out quickly. */
  has: string;
  /** How many letters are fixed. Patterns that say more are tried first. */
  size: number;
}
interface Words {
  exact: Map<string, string>;
  patterns: Pattern[];
  /** Every text is worked out once. */
  done: Map<string, string>;
}
let words: Words | null = null;
let current: Language = 'en';
export const language = (): Language => current;

const lower = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);
const upper = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const literal = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Gets a dictionary ready. A pattern with next to no words of its own, like "{0} of {1}", only takes short texts, or it would find itself in any sentence. */
export function setWords(code: Language, list: Record<string, string> | null): void {
  current = code;
  if (typeof document !== 'undefined') document.documentElement.lang = code;
  if (!list) return void (words = null);
  const exact = new Map<string, string>();
  const patterns: Pattern[] = [];
  for (const [key, value] of Object.entries(list)) {
    if (!/\{\d\}/.test(key)) {
      exact.set(key, value);
      if (!exact.has(lower(key))) exact.set(lower(key), lower(value));
      continue;
    }
    const fixed = key.split(/\{\d+\}/);
    const size = fixed.join('').replace(/[^\p{L}]/gu, '').length;
    patterns.push({ test: new RegExp(`^${fixed.map(literal).join(size < 4 ? '([^.!?;,]{1,30}?)' : size < 6 ? '([^.!?;]{1,40}?[?!]?)' : '([^]+?)')}$`), into: value, has: fixed.reduce((a, b) => (b.length > a.length ? b : a), ''), size });
  }
  patterns.sort((a, b) => b.size - a.size);
  words = { exact, patterns, done: new Map() };
}

export async function loadLanguage(code: Language): Promise<void> {
  if (code === current) return;
  if (code === 'en') return setWords('en', null);
  // Without the file, for example offline the first time, the app stays in English.
  const list = await FILES[code]().catch(() => null);
  setWords(list ? code : 'en', list?.default ?? null);
}

/** "and" in a list of words. */
const AND: Record<Language, string> = { en: ' and ', es: ' y ' };

/** What stood in a place: a word, or a list like "gin, lime juice and mint". In the middle of a sentence words start small, but names, which have no translation, stay. */
function part(text: string, inside: boolean): string {
  const small = inside ? lower : (made: string) => made;
  const whole = find(text);
  if (whole !== null) return whole === text ? whole : small(whole);
  return listed(text, small) ?? text;
}

/** A list, thing by thing, or null when nothing in it is known. "Naked and Famous" is no list. */
function listed(text: string, small?: (made: string) => string): string | null {
  const whole = !small; // a text of its own could be any sentence, so there everything must be known
  const list = /^(.+?)(\.?)$/.exec(text);
  if (!list) return null; // empty, or several lines
  const last = list[1]!.lastIndexOf(' and ');
  const items = last < 0 ? list[1]!.split(', ') : [...list[1]!.slice(0, last).split(', '), list[1]!.slice(last + 5)];
  const known = items.map(find);
  if (items.length < 2 || known.every((k) => k === null) || (whole && known.includes(null))) return null;
  const made = items.map((item, i) => (known[i] === null || known[i] === item ? item : small ? small(known[i]!) : known[i]!));
  return (last < 0 ? made.join(', ') : `${made.slice(0, -1).join(', ')}${/^h?i(?!e)/i.test(made.at(-1)!) && current === 'es' ? ' e ' : AND[current]}${made.at(-1)}`) + list[2];
}

function find(text: string): string | null {
  const { exact, patterns } = words!;
  const known = exact.get(text) ?? (/^\p{Lu}/u.test(text) && exact.has(lower(text)) ? upper(exact.get(lower(text))!) : undefined);
  if (known !== undefined) return known;
  for (const { test, into, has } of patterns) {
    if (!text.includes(has)) continue;
    const match = test.exec(text);
    if (match) return into.replace(/\{(\d+)\}/g, (_, n: string, at: number) => part(match[Number(n) + 1]!, /[\p{L},] $/u.test(into.slice(0, at))));
  }
  return null;
}

/** The text in the chosen language. */
export function t(text: string): string {
  if (!words || !/\p{L}{2}/u.test(text)) return text;
  const before = words.done.get(text);
  if (before !== undefined) return before;
  const [, start = '', middle = '', end = ''] = /^(\s*)([^]*?)(\s*)$/.exec(text)!;
  // An icon in front is no part of the sentence.
  const [, icons = '', bare = ''] = /^([\ue000-\uf8ff\s]*)([^]*)$/.exec(middle)!;
  let made = icons && words.exact.has(bare) ? icons + words.exact.get(bare)! : find(middle);
  if (made === null) {
    const sentences = bare.split(/(?<=[.!?:]) +(?=\p{Lu})/u);
    made = icons + (sentences.length > 1 ? sentences.map((s) => find(s) ?? s).join(' ') : (listed(bare) ?? bare));
  }
  made = start + made + end;
  if (words.done.size > 5000) words.done.clear();
  words.done.set(text, made);
  return made;
}

// --- Drawing ----------------------------------------------------------------------
/** Attributes that people read or hear. */
const SPOKEN = ['aria-label', 'placeholder', 'title', 'alt', 'label'];
/** Letters no text uses. Each stands for a piece of the screen inside a sentence. */
const PIECE = 0xe000;

function children(list: unknown): unknown {
  if (typeof list === 'string') return t(list);
  if (!Array.isArray(list) || !list.some((c) => typeof c === 'string')) return list;
  // "The same parts as the <link>, plus gin." is one sentence, and its order may change.
  const pieces: unknown[] = [];
  const whole = list.map((c: unknown) => (typeof c === 'string' || typeof c === 'number' ? String(c) : c === null || c === undefined || typeof c === 'boolean' ? '' : String.fromCharCode(PIECE + pieces.push(c) - 1))).join('');
  let made = t(whole);
  if (made === whole) {
    // Not known as a whole: at least the texts between the pieces.
    made = whole.split(/([\ue000-\uf8ff])/).map(t).join('');
    if (made === whole) return list;
  }
  return made.split(/([\ue000-\uf8ff])/).filter(Boolean).map((c) => {
    if (!/^[\ue000-\uf8ff]$/.test(c)) return c;
    // Named by its place in the English, so a field keeps what is typed in it when the words around it move.
    const piece = pieces[c.charCodeAt(0) - PIECE];
    return isValidElement(piece) && piece.key === null ? cloneElement(piece, { key: `piece${c.charCodeAt(0) - PIECE}` }) : piece;
  });
}

/**
 * Called for every element that is drawn; see src/languages/jsx-runtime.ts. What a person
 * typed is marked translate="no" and left alone.
 */
export function translated<P extends object>(type: unknown, props: P): P {
  if (!words || (typeof type !== 'string' && typeof type !== 'symbol') || (props as { translate?: string }).translate === 'no') return props;
  const old = props as Record<string, unknown>;
  const next: Record<string, unknown> = { ...old };
  if ('children' in old) next.children = children(old.children);
  for (const name of SPOKEN) if (typeof old[name] === 'string') next[name] = t(old[name]);
  return next as P;
}
