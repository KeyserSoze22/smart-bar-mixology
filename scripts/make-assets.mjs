// ============================================================================
// ICONS AND SPLASH SCREENS
// Draws every icon the web app, iOS and Android need from one source file,
// assets/icon-art.svg.
//
//   npm run assets
//
// Workflow: edit the source file, run this, and commit the results. The native
// parts are skipped until the ios/ and android/ folders exist.
// ============================================================================
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import sharp from 'sharp';

const SPACE = '#120d38'; // also in capacitor.config.ts and Android's ic_launcher_background.xml
const SKY = 'url(#sky)';
const SKY_DEFS = '<radialGradient id="sky" cx=".78" cy=".1" r="1.1"><stop offset="0" stop-color="#4a2196"/><stop offset=".5" stop-color="#1c1354"/><stop offset="1" stop-color="#0a0824"/></radialGradient>';
const source = await readFile('assets/icon-art.svg', 'utf8');
const inner = source.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

/** The artwork at a given scale, centred on a square, with an optional background. */
function square(scale, background, radius = 0) {
  const offset = (512 * (1 - scale)) / 2;
  const back = background ? `<rect width="512" height="512" rx="${radius}" fill="${background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${SKY_DEFS}</defs>${back}<g transform="translate(${offset} ${offset}) scale(${scale})">${inner}</g></svg>`;
}

async function png(svg, size, path, { opaque = false } = {}) {
  await mkdir(dirname(path), { recursive: true });
  let image = sharp(Buffer.from(svg), { density: 300 }).resize(size, size);
  if (opaque) image = image.flatten({ background: SPACE }).removeAlpha(); // the App Store rejects transparency
  await image.png({ compressionLevel: 9 }).toFile(path);
}

// --- Web --------------------------------------------------------------------
await mkdir('public/icons', { recursive: true });
await writeFile('public/icons/icon.svg', square(0.92, SKY, 112));
await Promise.all([
  png(square(0.92, SKY, 112), 192, 'public/icons/icon-192.png'),
  png(square(0.92, SKY, 112), 512, 'public/icons/icon-512.png'),
  png(square(0.72, SKY), 512, 'public/icons/maskable-512.png'), // launchers may crop to a circle
  png(square(0.9, SKY), 180, 'public/icons/apple-touch-icon.png', { opaque: true }),
]);

// --- iOS --------------------------------------------------------------------
const xcassets = 'ios/App/App/Assets.xcassets';
if (existsSync(xcassets)) {
  await png(square(0.9, SKY), 1024, `${xcassets}/AppIcon.appiconset/AppIcon-512@2x.png`, { opaque: true });
  // The launch screen crops this square to fill the display, so the art stays small.
  await png(square(0.2, SPACE), 2732, `${xcassets}/Splash.imageset/splash.png`, { opaque: true });
  const images = [1, 2, 3].map((n) => ({ idiom: 'universal', filename: 'splash.png', scale: `${n}x` }));
  await writeFile(`${xcassets}/Splash.imageset/Contents.json`, `${JSON.stringify({ images, info: { version: 1, author: 'xcode' } }, null, 2)}\n`);
}

// --- Android ----------------------------------------------------------------
const res = 'android/app/src/main/res';
if (existsSync(res)) {
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  await Promise.all(Object.entries(densities).flatMap(([name, k]) => [
    png(square(0.92, SKY, 112), 48 * k, `${res}/mipmap-${name}/ic_launcher.png`),
    png(square(0.72, SKY, 256), 48 * k, `${res}/mipmap-${name}/ic_launcher_round.png`),
    png(square(0.56, null), 108 * k, `${res}/mipmap-${name}/ic_launcher_foreground.png`), // only the middle 61% is always visible
  ]));
}
// --- Google Play listing ----------------------------------------------------
await png(square(0.92, SKY), 512, 'store/play-icon-512.png', { opaque: true });
// The banner at the top of the Play listing: the icon art in the middle of its sky.
const banner = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 500"><defs>${SKY_DEFS}</defs><rect width="1024" height="500" fill="${SKY}"/><g transform="translate(284 22) scale(.89)">${inner}</g></svg>`;
await sharp(Buffer.from(banner)).flatten({ background: SPACE }).removeAlpha().png().toFile('store/play-feature-1024x500.png');
console.log('Icons written');
