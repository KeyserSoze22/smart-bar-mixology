// ============================================================================
// DRINKS: search, filters and the full list
// The same screen twice. At #/all it is the index of every drink. At #/ the list makes
// room for the home page (Home.tsx) until something is typed, so searching starts
// right there and the keyboard stays open.
// ============================================================================
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useDice, type Source } from '../components/Dice';
import { DrinkIndex } from '../components/DrinkIndex';
import { DrinkGrid, Empty, Icon, IconButton, Page, Sheet, useSheet } from '../components/ui';
import { ALLERGEN_LABELS } from '../data/allergens';
import { BASE_LABELS, NEED_LABELS, STYLE_LABELS, TASTE_LABELS, type Need } from '../data/labels';
import type { Base, Recipe, Style, Taste } from '../data/types';
import { closest, filterRecipes, NO_FILTERS, SORT_LABELS, startWith, type Filters, type Sort } from '../lib/search';
import { standardDrinks, STRENGTH_LABELS, type StrengthBand } from '../lib/strength';
import { go, place } from '../state/router';
import { listWords } from '../lib/steps';
import { actions, useDrinks, useReady, useRecipes, useSaved, useSetOf } from '../state/store';
import { useTaste } from '../state/taste';
import { greeting, Home } from './Home';

/** Filters belong to a visit: Back returns to them, opening the list again starts fresh. */
const kept = new Map<string, Filters>();

function Chips<T extends string>({ label, labels, value, onChange }: { label: string; labels: Partial<Record<T, string>>; value: T | null; onChange: (value: T | null) => void }) {
  return (
    <fieldset className="chips">
      <legend>{label}</legend>
      <div>
        {(Object.entries(labels) as [T, string | undefined][]).filter(([, name]) => name).map(([id, name]) => (
          <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => onChange(value === id ? null : id)}>{name}</button>
        ))}
      </div>
    </fieldset>
  );
}

/** `start` is a word from the address, such as "gin" in #/all/gin. */
export function Drinks({ home = false, start = '' }: { home?: boolean; start?: string }) {
  const recipes = useRecipes();
  const drinks = useDrinks();
  const saved = useSaved();
  const favourites = useSetOf(saved.favourites);
  const [visit] = useState(place);
  const [typed, setFilters] = useState(() => kept.get(visit) ?? startWith(start));
  // The box answers each key at once, the list a moment later. Buttons never wait: the dice counts on them.
  const text = useDeferredValue(typed.text);
  const filters = useMemo(() => ({ ...typed, text }), [typed, text]);
  const ready = useReady();
  const sheet = useSheet();
  const box = useRef<HTMLInputElement>(null);

  // On a keyboard, "/" jumps to the search box from anywhere on this screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.matches('input, textarea, select');
      if (e.key !== '/' || typing || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      box.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // A filter chosen on the home page may lie outside the row.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chip = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (chip) row.current!.scrollLeft = chip.offsetLeft - (row.current!.clientWidth - chip.offsetWidth) / 2;
  }, []);
  const change = (patch: Partial<Filters>) => {
    const next = { ...typed, ...patch };
    kept.set(visit, next);
    setFilters(next);
  };
  // One card per drink. Searching and your own collections look through every version.
  const every = Boolean(filters.text.trim() || filters.mine || filters.favourites);
  const pool = every ? recipes : drinks;
  const personal = useTaste();
  const exact = useMemo(() => {
    const list = filterRecipes(pool, filters, favourites, ready);
    if (filters.sort !== 'taste' || !personal) return list;
    const score = new Map(list.map((r) => [r, personal.judge(r).score]));
    return list.sort((a, b) => score.get(b)! - score.get(a)!);
  }, [pool, filters, favourites, ready, personal]);
  const near = useMemo(() => (exact.length || !filters.text.trim() ? [] : closest(recipes, filters, favourites, ready)), [exact, recipes, filters, favourites, ready]);
  const found = exact.length ? exact : near;
  // What the sheet has switched on, as words, so it stays visible when closed.
  const chosen: [string, Partial<Filters>][] = [
    ...(filters.need ? [[NEED_LABELS[filters.need], { need: null }] as [string, Partial<Filters>]] : []),
    ...(filters.style ? [[STYLE_LABELS[filters.style], { style: null }] as [string, Partial<Filters>]] : []),
    ...(filters.taste ? [[TASTE_LABELS[filters.taste], { taste: null }] as [string, Partial<Filters>]] : []),
    ...(filters.strength ? [[STRENGTH_LABELS[filters.strength], { strength: null }] as [string, Partial<Filters>]] : []),
    ...(filters.sort !== 'name' ? [[SORT_LABELS[filters.sort], { sort: 'name' }] as [string, Partial<Filters>]] : []),
  ];
  const filtering = chosen.length > 0 || Boolean(filters.text.trim() || filters.base || filters.favourites || filters.ready || filters.mine);
  const listing = !home || filtering;
  const cards = saved.settings.view === 'cards';
  /** The main version of a Negroni is listed under N, whatever its own name. */
  const nameOf = (r: Recipe) => (!every && r.from && recipes.find((x) => x.id === r.from)?.name) || r.name;
  const { avoid, strongest, region } = saved.settings;
  const without = [...avoid.map((a) => ALLERGEN_LABELS[a].toLowerCase()), ...(strongest !== null ? [`more than ${standardDrinks(strongest, region)}`] : [])];
  const count = `${found.length} ${found.length === 1 ? 'drink' : 'drinks'}`;

  /** With filters on, random drinks come from what they show. */
  const words = [filters.text.trim() && `“${filters.text.trim()}”`, filters.ready && 'can make', filters.favourites && 'favorites', filters.mine && 'my recipes', filters.base && BASE_LABELS[filters.base], ...chosen.filter(([, off]) => !('sort' in off)).map(([label]) => label)].filter(Boolean).join(', ');
  const listed: Source | undefined = words && found.length ? { ids: new Set(found.map((r) => r.id)), label: words } : undefined;
  const rollHere = useDice({ from: listed });

  // Only offer choices that have something to show: zero-proof mode has one base and nothing smoky.
  const bases = Object.fromEntries((Object.entries(BASE_LABELS) as [Base, string][]).filter(([id]) => recipes.some((r) => r.base === id))) as Partial<Record<Base, string>>;
  const styles = Object.fromEntries((Object.entries(STYLE_LABELS) as [Style, string][]).filter(([id]) => recipes.some((r) => r.style === id))) as Partial<Record<Style, string>>;
  const tastes = Object.fromEntries((Object.entries(TASTE_LABELS) as [Taste, string][]).filter(([id]) => recipes.some((r) => r.taste.includes(id)))) as Partial<Record<Taste, string>>;

  return (
    <Page
      title={home ? greeting() : 'All drinks'}
      home={home}
      back={!home}
      actions={
        listing ? (
          <IconButton icon={cards ? 'list' : 'grid'} label={cards ? 'Show as a list' : 'Show as cards'} onClick={() => actions.set({ view: cards ? 'list' : 'cards' })} />
        ) : (
          <>
            <IconButton icon="spark" label="Your sky" onClick={() => go('/sky')} />
            <span className="only-narrow"><IconButton icon="settings" label="Settings" onClick={() => go('/settings')} /></span>
          </>
        )
      }
    >
      <div className="search">
        <Icon name="search" />
        <input ref={box} type="search" value={typed.text} onChange={(e) => change({ text: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder="Drink or ingredient" aria-label="Search drinks or ingredients" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
        {listing ? (
          <button type="button" className="filter-button" aria-haspopup="dialog" onClick={sheet.show}>
            <Icon name="filter" />Filters{chosen.length > 0 && <b className="badge" key={chosen.length}>{chosen.length}</b>}
          </button>
        ) : <a className="filter-button" href="#/all">All {drinks.length}</a>}
      </div>

      {listing ? <>
      <div className="scroller" role="group" aria-label="Base" ref={row}>
        {ready.size > 0 && <button type="button" className="chip" aria-pressed={filters.ready} onClick={() => change({ ready: !filters.ready })}><Icon name="check" />Can make</button>}
        <button type="button" className="chip" aria-pressed={filters.favourites} onClick={() => change({ favourites: !filters.favourites })}><Icon name="star" filled={filters.favourites} />Favorites</button>
        {recipes.some((r) => r.custom) && <button type="button" className="chip" aria-pressed={filters.mine} onClick={() => change({ mine: !filters.mine })}><Icon name="edit" />Mine</button>}
        {Object.keys(bases).length > 1 && (Object.entries(bases) as [Base, string][]).map(([id, name]) => (
          <button key={id} type="button" className="chip" aria-pressed={filters.base === id} onClick={() => change({ base: filters.base === id ? null : id })}>{name}</button>
        ))}
      </div>

      {chosen.length > 0 && (
        <div className="inline" role="group" aria-label="Filters in use">
          {chosen.map(([label, off]) => <button key={label} type="button" className="chip on" onClick={() => change(off)} aria-label={`Remove ${label}`}>{label}<Icon name="close" /></button>)}
        </div>
      )}

      {sheet.open && (
        <Sheet
          title="Filters"
          onClose={sheet.close}
          footer={<>
            <button type="button" className="button quiet" disabled={!chosen.length} onClick={() => change({ need: null, style: null, taste: null, strength: null, sort: 'name' })}>Clear</button>
            <button type="button" className="button primary" onClick={sheet.close}>{exact.length ? `Show ${count}` : 'Nothing matches'}</button>
          </>}
        >
          <Chips<Need> label="Good for" labels={saved.settings.show === 'zero' ? { ...NEED_LABELS, original: undefined } : NEED_LABELS} value={filters.need} onChange={(need) => change({ need })} />
          <Chips<Style> label="Style" labels={styles} value={filters.style} onChange={(style) => change({ style })} />
          <Chips<Taste> label="Taste" labels={tastes} value={filters.taste} onChange={(taste) => change({ taste })} />
          {saved.settings.show !== 'zero' && <Chips<StrengthBand> label="Alcohol per drink" labels={STRENGTH_LABELS} value={filters.strength} onChange={(strength) => change({ strength })} />}
          <Chips<Sort> label="Order" labels={{ ...SORT_LABELS, ...(personal ? {} : { taste: undefined }), ...(saved.settings.calories ? {} : { lean: undefined }) }} value={filters.sort} onChange={(sort) => change({ sort: sort ?? 'name' })} />
        </Sheet>
      )}

      <div className="section-head">
        <h2 aria-live="polite">{near.length ? `Closest to “${filters.text.trim()}”` : count}</h2>
        {filtering ? <div className="inline">{found.length > 1 && <button type="button" className="text-button" onClick={() => rollHere()}>Pick one for me</button>}<button type="button" className="text-button" onClick={() => change(NO_FILTERS)}>Clear</button></div> : <a className="text-button" href="#/edit"><Icon name="plus" />Add your own</a>}
      </div>
      {without.length > 0 && !every && <p className="small">Left out: drinks with {listWords(without)}. <a href="#/settings">Change</a></p>}
      {found.length ? (
        cards ? <DrinkGrid recipes={found} mark /> : <DrinkIndex recipes={found} nameOf={filters.sort === 'name' && !filters.text.trim() && found.length > 12 ? nameOf : undefined} />
      ) : filters.favourites && !favourites.size ? (
        <Empty title="No favorites yet">Tap the star on any drink to keep it here.</Empty>
      ) : (
        <Empty title="Nothing matches" action={<button type="button" className="button" onClick={() => change(NO_FILTERS)}>Clear filters</button>}>Try fewer words, or search for a single ingredient.</Empty>
      )}
      </> : <Home />}
    </Page>
  );
}
