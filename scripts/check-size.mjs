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

const LIMITS = { js: 160, css: 14 }; // KB, for each edition

let tooBig = false;
for (const folder of ['dist/assets', 'dist/zero/assets']) {
  for (const [type, limit] of Object.entries(LIMITS)) {
    const files = readdirSync(folder).filter((name) => name.endsWith(`.${type}`));
    if (!files.length) throw new Error(`No .${type} files in ${folder}. Run npm run build first.`);
    const size = files.reduce((sum, name) => sum + gzipSync(readFileSync(`${folder}/${name}`)).length, 0) / 1024;
    console.log(`${folder} ${type}: ${size.toFixed(1)} KB of ${limit} KB`);
    if (size > limit) tooBig = true;
  }
}
if (tooBig) {
  console.error('The app is larger than its limit.');
  process.exit(1);
}
