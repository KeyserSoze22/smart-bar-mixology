// ============================================================================
// COMMON MISREADINGS
// Repairs what the text reader gets wrong in a predictable way. Only for text from a
// picture: what a person types, or what a PDF says, stays as it is.
// ============================================================================

/** The reader does not know "ñ" and writes "fi", "ii" or "ri". These are the words menus use. */
const WITH_TILDE = ['jalapeño', 'piña', 'añejo', 'señor', 'señora', 'señorita', 'mañana', 'niño', 'niña', 'españa', 'español', 'caña', 'cabaña', 'doña', 'montaña', 'sueño', 'otoño', 'viña', 'cariño', 'baño', 'compañero', 'muñeca', 'peña'];
const TILDE = new RegExp(`(?<!\\p{L})(${WITH_TILDE.map((word) => word.replace('ñ', "(?:fi|fl|fii|ii|iii|ri|rl|rfi)")).join('|')})(s?)(?!\\p{L})`, 'giu');
const plainest = (word: string): string => word.toLowerCase().replace(/[^\p{L}]/gu, '');

function withTilde(found: string, word: string, many: string): string {
  // The start and the end of the word are right, so they tell which one it is.
  const low = plainest(word);
  const known = WITH_TILDE.find((w) => {
    const [start = '', end = ''] = w.split('ñ');
    return low.startsWith(start) && low.endsWith(end) && low.length <= w.length + 2 && low.length >= w.length;
  });
  if (!known) return found;
  const shaped = word === word.toUpperCase() ? known.toUpperCase() : /^\p{Lu}/u.test(word) ? known[0]!.toUpperCase() + known.slice(1) : known;
  return shaped + many;
}

export function mend(line: string): string {
  return line
    .replace(TILDE, withTilde)
    // "Ol¢" is "Olé", but "50¢" is a price.
    .replace(/(\p{L})¢/gu, '$1é')
    // "01d Harbor" is "Old Harbor". "1st", "10yr" and "100ml" are right.
    .replace(/(?<![\p{L}\d])0(?=1?\p{Ll}{1,}\b)/gu, 'O')
    .replace(/(?<=(?<![\p{L}\d])\p{L}+)1(?=\p{Ll})/gu, 'l')
    .replace(/(?<=(?<![\p{L}\d])\p{Lu}?\p{Ll}+)0(?=\p{Ll})/gu, 'o')
    // "CopperCanyon" lost its space. "McCall" and "MacKenzie" have none.
    .replace(/(?<!\p{L})(?!Mac|Van|Von|Des|San)(\p{Lu}\p{Ll}{2,})(\p{Lu}\p{Ll}{2,})(?!\p{L})/gu, '$1 $2')
    // One bracket on its own is the edge of the page or a curl of the first letter.
    .replace(/^([^()]*)[()]([^()]*)$/, '$1$2')
    .trim();
}
