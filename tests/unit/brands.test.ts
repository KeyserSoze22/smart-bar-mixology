// ============================================================================
// BRAND AND VENUE CHECK
// The app describes styles, never products or places. This test reads every
// file that ships or is published and fails if a known name appears.
//
// Workflow: add a name here when you think of one. Two files are exempt: this one, and
// src/data/menuWords.ts, which has to know product names to read a menu that uses them.
// tests/unit/menu.test.ts proves that none of those can reach the screen.
// ============================================================================
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const NAMES = [
  // Spirits
  "tito'?s", 'smirnoff', '\\babsolut\\b', 'grey goose', 'ketel', 'bacardi', 'captain morgan', "myers'?s", 'malibu', 'havana club', 'goslings?', 'pusser', 'appleton', 'plantation rum',
  'espol[oò]n', 'patr[oó]n', 'casamigos', 'don julio', 'jose cuervo', 'bushmills', 'jameson', 'jack daniel', 'jim beam', "maker'?s mark", 'bulleit', 'lagavulin', 'laphroaig', 'hennessy', 'courvoisier',
  'tanqueray', 'bombay sapphire', 'beefeater', "hendrick'?s", 'southern comfort',
  // Liqueurs, aperitifs and bitters
  'cointreau', 'grand marnier', 'kahl[uú]a', 'baileys', 'campari', 'aperol', 'chartreuse', 'b[eé]n[eé]dictine', 'drambuie', 'luxardo', 'lillet', 'cinzano', 'martini & rossi', 'cynar', 'amaro nonino', 'averna',
  'fernet[- ]branca', 'galliano', 'disaronno', 'frangelico', 'chambord', 'midori', 'st[.-]? ?germain', 'dekuyper', "pimm'?s", 'suze', 'pernod', 'angostura', "peychaud'?s", 'j[aä]germeister',
  // Mixers and pantry
  'coca[- ]cola', '\\bcoke\\b', 'pepsi', 'sprite', '7[- ]?up', 'red bull', 'fever[- ]tree', 'schweppes', 'topo chico', 'jarritos', 'squirt', 'ocean spray', '\\bdole\\b', "rose'?s (lime|grenadine)", 'monin', 'torani', 'coco l[oó]pez',
  'taj[ií]n', 'tabasco', 'old bay', 'clamato', 'guinness', 'simply lemonade', 'yeti', 'publix',
  // Trademarked drink names
  "dark '?n'? stormy", 'painkiller', 'arnold palmer', "tommy'?s margarita", 'porn star',
  // Venues, places and trip details from the earlier version
  "mcguire'?s", 'back ?porch', 'steamer', 'destin\\b', 'gulf coast', 'emory chenoweth', 'irish wake', 'vacation', 'condo\\b', 'itinerary', 'souvenir', 'beach bucket', 'beach bar', 'resort',
];
const PATTERN = new RegExp(`(${NAMES.join('|')})`, 'i');

const ROOTS = ['src', 'public', 'docs', 'index.html', 'README.md', 'AGENTS.md', 'package.json', 'capacitor.config.ts', 'tests/e2e'];
const READS_MENUS = join('src', 'data', 'menuWords.ts');
const TEXT = /\.(tsx?|css|html|md|json|webmanifest|svg|txt)$/;

function files(path: string): string[] {
  try {
    if (statSync(path).isFile()) return TEXT.test(path) ? [path] : [];
  } catch {
    return []; // not created yet
  }
  return readdirSync(path).flatMap((name) => files(join(path, name)));
}

it('mentions no brands, venues or trip details', () => {
  const hits = ROOTS.flatMap(files).filter((file) => file !== READS_MENUS).flatMap((file) =>
    readFileSync(file, 'utf8')
      .split('\n')
      .flatMap((line, i) => {
        const match = PATTERN.exec(line);
        return match ? [`${file}:${i + 1} "${match[0]}"`] : [];
      }),
  );
  expect(hits).toEqual([]);
});

it('would catch a brand if one appeared', () => {
  expect(PATTERN.test('Add 1 oz Campari')).toBe(true);
  expect(PATTERN.test('red bitter aperitivo')).toBe(false);
});
