// ============================================================================
// ADD THE READER CHECK to an unpacked copy of the app
//
//   node scripts/ci/add-reader-check.mjs path/to/public
//
// Puts the sample menu and reader-check.js next to the app's index.html and loads the
// script from it. Used by the smoke tests on a throwaway copy only.
// ============================================================================
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];
const page = join(folder, 'index.html');
const html = readFileSync(page, 'utf8');
if (!html.includes('</head>')) throw new Error(`${page} has no </head>`);
copyFileSync(new URL('./reader-check.js', import.meta.url), join(folder, 'reader-check.js'));
copyFileSync(new URL('../../tests/fixtures/menu.jpg', import.meta.url), join(folder, 'reader-check.jpg'));
writeFileSync(page, html.replace('</head>', '<script type="module" src="./reader-check.js"></script></head>'));
