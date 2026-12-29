// ============================================================================
// BUILD CONFIGURATION
//
//   vite build                 the web app for GitHub Pages, with an offline worker
//   vite build --mode zero     Cosmic Zero, into dist/zero (run it second)
//   vite build --mode native   the web app for iOS and Android, no worker
//
// `npm run build` does the first two.
//
// Paths are relative so one build works on any host or inside a native shell.
// ============================================================================
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };
import shell from './shell.json' with { type: 'json' };

// --- Updates for the phone apps ----------------------------------------------
// Lists the finished files with their fingerprints in update.json. The phone apps compare
// the website's list with their own: see src/lib/updates.ts.
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
function updateList(): Plugin {
  return {
    name: 'update-list',
    apply: 'build',
    closeBundle() {
      const files = walk('dist')
        .map((file) => ({ file, path: relative('dist', file).replaceAll('\\', '/') }))
        .filter(({ path }) => !/^(sw\.js|update\.json|zero\/.*|.*\.map)$/.test(path))
        .map(({ file, path }) => ({ path, data: readFileSync(file) }))
        .map(({ path, data }) => [path, createHash('sha256').update(data).digest('hex'), data.length]);
      writeFileSync('dist/update.json', JSON.stringify({ version: pkg.version, needs: shell.needs, files }));
    },
  };
}

// --- Offline support --------------------------------------------------------
// After a web build, list every output file and stamp the list into sw.js. The
// cache name is a hash of the contents, so any change ships a fresh cache.
function offlineWorker(zero: boolean): Plugin {
  let outDir = 'dist';
  return {
    name: 'offline-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files = walk(outDir).filter((f) => !/(sw\.js|update\.json|\.map)$/.test(f) && !/^(zero|reader)\b/.test(relative(outDir, f))).sort();
      const hash = createHash('sha256');
      for (const file of files) hash.update(readFileSync(file));
      const list = files.map((f) => `./${relative(outDir, f).replaceAll('\\', '/')}`).map((f) => (f === './index.html' ? './' : f));
      const worker = readFileSync('src/sw.template.js', 'utf8')
        .replaceAll("'__PREFIX__'", JSON.stringify(zero ? 'zero-bar' : 'smart-bar'))
        .replace("'__READER__'", JSON.stringify(READER))
        .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace("['__FILES__']", JSON.stringify(list));
      writeFileSync(join(outDir, 'sw.js'), worker);
    },
  };
}

// --- Text reader --------------------------------------------------------------
// The files that find words in a photo of a menu (Tesseract) and that open a PDF (PDF.js),
// both Apache 2.0. They are served from this site like everything else, but only fetched
// when someone uses them. The older-browser build of PDF.js also runs on current ones.
// Raise the number after the dash when stayHere.js changes: phones and browsers keep this folder.
const READER = `reader/${pkg.dependencies['tesseract.js']}-1/`;
const PDF = `pdf-${pkg.dependencies['pdfjs-dist']}/`;
/** Bottle labels are read by two networks (models/README.md) that ONNX Runtime (MIT) runs. */
const NETWORKS = 'PP-OCRv5';
const LABELS = `labels-${NETWORKS}-${pkg.dependencies['onnxruntime-web']}/`;
const READER_FILES: Record<string, string> = {
  'worker.min.js': 'tesseract.js/dist/worker.min.js',
  'tesseract-core-simd-lstm.js': 'tesseract.js-core/tesseract-core-simd-lstm.js',
  'tesseract-core-simd-lstm.wasm': 'tesseract.js-core/tesseract-core-simd-lstm.wasm',
  'eng.traineddata': '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  'LICENSE.txt': 'tesseract.js-core/LICENSE',
  [`${PDF}pdf.js`]: 'pdfjs-dist/legacy/build/pdf.min.mjs',
  [`${PDF}pdf.worker.js`]: 'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
  // Scanned pages are often stored in one of these two picture formats.
  [`${PDF}openjpeg.wasm`]: 'pdfjs-dist/wasm/openjpeg.wasm',
  [`${PDF}jbig2.wasm`]: 'pdfjs-dist/wasm/jbig2.wasm',
  [`${PDF}qcms_bg.wasm`]: 'pdfjs-dist/wasm/qcms_bg.wasm',
  [`${PDF}LICENSE.txt`]: 'pdfjs-dist/LICENSE',
  [`${PDF}LICENSE_OPENJPEG.txt`]: 'pdfjs-dist/wasm/LICENSE_OPENJPEG',
  [`${PDF}LICENSE_JBIG2.txt`]: 'pdfjs-dist/wasm/LICENSE_JBIG2',
  [`${PDF}LICENSE_QCMS.txt`]: 'pdfjs-dist/wasm/LICENSE_QCMS',
  [`${LABELS}engine.wasm`]: 'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  [`${LABELS}find.onnx`]: '../models/find.onnx',
  [`${LABELS}read.onnx`]: '../models/read.onnx',
  [`${LABELS}letters.txt`]: '../models/letters.txt',
  [`${LABELS}LICENSE.txt`]: '../models/LICENSE.txt',
};
/** The two workers that are not ours start with the same lock as ours. */
const readerFile = (name: string): string | Buffer => {
  const file = readFileSync(join('node_modules', READER_FILES[name]!));
  return /worker(\.min)?\.js$/.test(name) ? `${readFileSync('src/lib/stayHere.js', 'utf8')}\n${file.toString('utf8')}` : file;
};
function textReader(): Plugin {
  return {
    name: 'text-reader',
    generateBundle() {
      for (const name of Object.keys(READER_FILES)) this.emitFile({ type: 'asset', fileName: READER + name, source: readerFile(name) });
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = (request.url ?? '').split(READER)[1]?.split('?')[0] ?? '';
        if (!READER_FILES[name]) return next();
        response.setHeader('Content-Type', /\.js$/.test(name) ? 'text/javascript' : 'application/octet-stream');
        response.end(readerFile(name));
      });
    },
  };
}

/**
 * ONNX Runtime names its 15 MB engine in a way that makes the build add a copy. It is served
 * above already, and photoText.worker.ts hands it over, so the copy is left out.
 */
function oneEngine(): Plugin {
  return {
    name: 'one-engine',
    enforce: 'pre',
    transform: (code, id) => (/onnxruntime-web/.test(id) ? { code: code.replace(/new URL\(\s*(["'])ort-wasm[\w.-]*\.wasm\1\s*,\s*import\.meta\.url\s*\)/g, 'new URL(import.meta.url)'), map: null } : undefined),
  };
}

// --- Content security policy ------------------------------------------------
// Added to builds only, because the dev server needs inline scripts. Nothing may
// load from, or send to, any other site. The phone apps have no site of their own, so for
// their updates they may also read the app's website. Workers are not covered: see stayHere.js.
function contentSecurityPolicy(zero: boolean): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    `connect-src 'self'${zero ? '' : ' https://keysersoze22.github.io/smart-bar-mixology/'}`,
    "base-uri 'none'",
    "form-action 'none'",
    // No text may become HTML or code: see src/lib/guard.ts.
    "require-trusted-types-for 'script'",
    'trusted-types default',
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }],
  };
}

// --- Cosmic Zero ---------------------------------------------------------
/** The alcohol-free edition's own name and description in the page's head. */
function zeroHead(): Plugin {
  const summary = 'Balanced alcohol-free drinks for whatever is in your kitchen.';
  return {
    name: 'zero-head',
    transformIndexHtml: (html) =>
      html
        .replaceAll('Cosmic Mixology', 'Cosmic Zero')
        .replaceAll('content="Cosmic"', 'content="Cosmic Zero"')
        .replaceAll(/Balanced cocktail and zero-proof recipes for whatever is on your shelf\./g, summary),
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'zero' ? 'public-zero' : 'public',
  // Every element passes src/languages/jsx-runtime.ts, which puts the chosen language on the screen.
  resolve: { alias: { '@languages': fileURLToPath(new URL('./src/languages', import.meta.url)) } },
  plugins: [react({ jsxImportSource: '@languages' }), contentSecurityPolicy(mode === 'zero'), ...(mode === 'zero' ? [zeroHead()] : [textReader(), updateList()]), ...(mode === 'native' ? [] : [offlineWorker(mode === 'zero')])],
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __READER_PATH__: JSON.stringify(READER), __PDF_PATH__: JSON.stringify(READER + PDF), __LABELS_PATH__: JSON.stringify(READER + LABELS), __ZERO_EDITION__: JSON.stringify(mode === 'zero'), __SELF_UPDATE__: JSON.stringify(mode !== 'zero' && process.env.STORE_BUILD !== '1') },
  worker: { format: 'es', plugins: () => [oneEngine()] },
  build: { target: 'es2022', assetsInlineLimit: 0, outDir: mode === 'zero' ? 'dist/zero' : 'dist' },
  test: { include: ['tests/unit/**/*.test.{ts,tsx}'] },
}));
