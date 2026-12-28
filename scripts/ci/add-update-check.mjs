// ============================================================================
// ADD THE UPDATE CHECK to an unpacked copy of the app
//
//   node scripts/ci/add-update-check.mjs path/to/public
//
// Puts version 99.0.0 into the copy, in next/, and lets the app find it there instead of on
// the website. Everything else is real: the phone stores the files, switches to them and
// keeps them. Used by the smoke tests on a throwaway copy only.
//   update-check.js   in the old version: says on the screen when the new one is ready
//   update-done.js    in the new version: says so, and counts its starts
// ============================================================================
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { nextVersion } from './next-version.mjs';

const folder = process.argv[2];
/** The script must run before the app's own, so it goes right after the security policy. */
const addScript = (html, name) => {
  const changed = html.replace(/(<meta http-equiv="Content-Security-Policy"[^>]*>)/, `$1<script src="./${name}"></script>`);
  if (changed === html) throw new Error('index.html has no security policy to put the script after');
  return changed;
};

const next = nextVersion(folder, (path, data) => (path === 'index.html' ? Buffer.from(addScript(data.toString(), 'icons/update-done.js')) : data));
for (const [path, data] of next) {
  mkdirSync(join(folder, 'next', dirname(path)), { recursive: true });
  writeFileSync(join(folder, 'next', path), data);
}
// Not in the list of files on purpose for the old version; the new one needs its script listed.
const done = readFileSync(new URL('./update-done.js', import.meta.url));
const list = JSON.parse(next.get('update.json').toString());
const { createHash } = await import('node:crypto');
list.files.push(['icons/update-done.js', createHash('sha256').update(done).digest('hex'), done.length]);
writeFileSync(join(folder, 'next/update.json'), JSON.stringify(list));
writeFileSync(join(folder, 'next/icons/update-done.js'), done);

copyFileSync(new URL('./update-check.js', import.meta.url), join(folder, 'update-check.js'));
const page = join(folder, 'index.html');
writeFileSync(page, addScript(readFileSync(page, 'utf8'), 'update-check.js'));
