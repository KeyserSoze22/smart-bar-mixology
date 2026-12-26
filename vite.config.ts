// ============================================================================
// BUILD CONFIGURATION
//
//   npm run build        web build for GitHub Pages, with an offline worker
//   vite build --mode native   the same app for iOS and Android, no worker
//
// Paths are relative so one build works on any host or inside a native shell.
// ============================================================================
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

// --- Offline support --------------------------------------------------------
// After a web build, list every output file and stamp the list into sw.js. The
// cache name is a hash of the contents, so any change ships a fresh cache.
function offlineWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'offline-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
      const files = walk(outDir).filter((f) => !/(sw\.js|\.map)$/.test(f)).sort();
      const hash = createHash('sha256');
      for (const file of files) hash.update(readFileSync(file));
      const list = files.map((f) => `./${relative(outDir, f).replaceAll('\\', '/')}`).map((f) => (f === './index.html' ? './' : f));
      const worker = readFileSync('src/sw.template.js', 'utf8')
        .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace("['__FILES__']", JSON.stringify(list));
      writeFileSync(join(outDir, 'sw.js'), worker);
    },
  };
}

// --- Content security policy ------------------------------------------------
// Added to builds only, because the dev server needs inline scripts. Nothing may
// load from, or send to, any other site.
function contentSecurityPolicy(): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }],
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), contentSecurityPolicy(), ...(mode === 'native' ? [] : [offlineWorker()])],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { include: ['tests/unit/**/*.test.{ts,tsx}'] },
}));
