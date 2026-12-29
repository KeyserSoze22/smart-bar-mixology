// ============================================================================
// DOWNLOAD SIZE LIMIT
// Fails when the app grows past what opens quickly on a slow phone connection.
//
//   npm run build && npm run size
//
// Counts what a first visit needs, compressed the way the host sends it. Raise a
// limit only on purpose, in its own commit, and say why.
// ============================================================================
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const LIMITS = { js: 160, css: 15 }; // KB to start the app, for each edition
const LANGUAGE = 90; // KB for one language, fetched only when it is chosen
const LATER = 135; // KB of script fetched only when used: the ratio lab, themes, guides, tips, settings, the home page editor, reading menus, recipes, bottles and PDFs, planning a party, your taste, and phone features

const ALL = 39; // MB of all files together

let tooBig = false;
function check(folder, label, names, limit) {
  const size = names.reduce((sum, name) => sum + gzipSync(readFileSync(`${folder}/assets/${name}`)).length, 0) / 1024;
  console.log(`${folder} ${label}: ${size.toFixed(1)} KB of ${limit} KB`);
  if (size > limit) tooBig = true;
}
for (const folder of ['dist', 'dist/zero']) {
  const page = readFileSync(`${folder}/index.html`, 'utf8');
  for (const [type, limit] of Object.entries(LIMITS)) {
    const files = readdirSync(`${folder}/assets`).filter((name) => name.endsWith(`.${type}`));
    // The page names what it needs to start; anything else is fetched when it is used.
    const start = files.filter((name) => page.includes(name));
    if (!start.length) throw new Error(`No .${type} files in ${folder}. Run npm run build first.`);
    check(folder, type, start, limit);
    if (type !== 'js') continue;
    const languages = files.filter((name) => /^(es)-/.test(name));
    for (const name of languages) check(folder, `language ${name.slice(0, 2)}`, [name], LANGUAGE);
    check(folder, 'js for later', files.filter((name) => !start.includes(name) && !languages.includes(name)), LATER);
  }
}
// Phone apps that are already installed refuse an update of more than 40 MB in all: MOST_BYTES
// in src/lib/updates.ts. Going over it would cut them off from every later version.
const everything = JSON.parse(readFileSync('dist/update.json', 'utf8')).files.reduce((sum, [, , size]) => sum + size, 0) / 1e6;
console.log(`dist everything, for the phone apps: ${everything.toFixed(1)} MB of ${ALL} MB`);
if (everything > ALL) tooBig = true;

if (tooBig) {
  console.error('The app is larger than its limit.');
  process.exit(1);
}
