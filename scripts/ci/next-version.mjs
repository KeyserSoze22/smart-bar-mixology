// ============================================================================
// THE NEXT VERSION, for testing updates
// Makes version 99.0.0 out of a finished build, the way a real one differs: scripts that
// changed have new names, and everything that mentions them changes too. The rest stays.
// ============================================================================
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const NEXT = '99.0.0';

/** Every file of the next version by its path, with its update.json. `change` may spoil or extend a file. */
export function nextVersion(folder, change = (_path, data) => data) {
  const { version, needs, files } = JSON.parse(readFileSync(join(folder, 'update.json'), 'utf8'));
  const scripts = files.flatMap(([path]) => /^assets\/(.+)\.js$/.exec(path)?.[1] ?? []);
  const renew = (text) => scripts.reduce((all, name) => all.replaceAll(`${name}.js`, `${name}-next.js`), text);
  const site = new Map(
    files.map(([path]) => {
      const data = readFileSync(join(folder, path));
      const isCode = /^(index\.html|assets\/.+\.js)$/.test(path);
      return [renew(path), change(path, isCode ? Buffer.from(renew(data.toString()).replaceAll(version, NEXT)) : data)];
    }),
  );
  const list = [...site].map(([path, data]) => [path, createHash('sha256').update(data).digest('hex'), data.length]);
  return site.set('update.json', Buffer.from(JSON.stringify({ version: NEXT, needs, files: list })));
}
