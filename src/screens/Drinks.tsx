// ============================================================================
// DRINKS: search, filters, the drink of the day and the full list
// ============================================================================
import { useMemo, useState } from 'react';
import { DrinkArt } from '../components/DrinkArt';
import { DrinkGrid, Empty, Icon, IconButton, Page, RatioBar, tint } from '../components/ui';
import { BASE_LABELS, NEED_LABELS, STYLE_LABELS, TASTE_LABELS, type Need } from '../data/labels';
import type { Base, Recipe, Style, Taste } from '../data/types';
import { filterRecipes, NO_FILTERS, type Filters } from '../lib/search';
import { analyseRecipe, STRENGTH_LABELS, type StrengthBand } from '../lib/strength';
import { go } from '../state/router';
import { useRecipes, useSaved, useSetOf } from '../state/store';

/** Filters outlive the screen, so coming back from a recipe keeps them. */
let remembered: Filters = NO_FILTERS;

/** The same drink all day, moving through the list without obvious order. */
function drinkOfTheDay(recipes: Recipe[]): Recipe | undefined {
  const now = new Date();
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  return recipes[(day * 61) % recipes.length];
}

function Chips<T extends string>({ label, labels, value, onChange }: { label: string; labels: Partial<Record<T, string>>; value: T | null; onChange: (value: T | null) => void }) {
  return (
    <fieldset className="chips">
      <legend>{label}</legend>
      <div>
        {(Object.entries(labels) as [T, string][]).map(([id, name]) => (
          <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => onChange(value === id ? null : id)}>{name}</button>
        ))}
      </div>
    </fieldset>
  );
}

export function Drinks() {
  const recipes = useRecipes();
  const saved = useSaved();
  const favourites = useSetOf(saved.favourites);
  const [filters, setFilters] = useState(remembered);
  const [open, setOpen] = useState(false);

  const change = (patch: Partial<Filters>) => {
    remembered = { ...filters, ...patch };
    setFilters(remembered);
  };
  const found = useMemo(() => filterRecipes(recipes, filters, favourites), [recipes, filters, favourites]);
  const extra = [filters.style, filters.taste, filters.strength, filters.need].filter(Boolean).length;
  const filtering = extra > 0 || Boolean(filters.text.trim() || filters.base || filters.favourites);
  const today = drinkOfTheDay(recipes);

  // Only offer bases that have something to show (zero-proof mode has one).
  const bases = Object.fromEntries((Object.entries(BASE_LABELS) as [Base, string][]).filter(([id]) => recipes.some((r) => r.base === id))) as Partial<Record<Base, string>>;

  return (
    <Page
      title="Drinks"
      actions={
        <>
          <IconButton icon="dice" label="Surprise me" onClick={() => { const pick = found[Math.floor(Math.random() * found.length)]; if (pick) go(`/drink/${pick.id}`); }} />
          <span className="only-narrow"><IconButton icon="settings" label="Settings" onClick={() => go('/settings')} /></span>
        </>
      }
    >
      <div className="search">
        <Icon name="search" />
        <input type="search" value={filters.text} onChange={(e) => change({ text: e.target.value })} placeholder="Search drinks or ingredients" aria-label="Search drinks or ingredients" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
        <button type="button" className="filter-button" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
          <Icon name="filter" />Filters{extra > 0 && <b className="badge">{extra}</b>}
        </button>
      </div>

      <div className="scroller" role="group" aria-label="Base">
        <button type="button" className="chip" aria-pressed={filters.favourites} onClick={() => change({ favourites: !filters.favourites })}><Icon name="star" filled={filters.favourites} />Favorites</button>
        {Object.keys(bases).length > 1 && (Object.entries(bases) as [Base, string][]).map(([id, name]) => (
          <button key={id} type="button" className="chip" aria-pressed={filters.base === id} onClick={() => change({ base: filters.base === id ? null : id })}>{name}</button>
        ))}
      </div>

      {open && (
        <section id="filters" className="panel filters">
          <Chips<Need> label="Good for" labels={NEED_LABELS} value={filters.need} onChange={(need) => change({ need })} />
          <Chips<Style> label="Style" labels={STYLE_LABELS} value={filters.style} onChange={(style) => change({ style })} />
          <Chips<Taste> label="Taste" labels={TASTE_LABELS} value={filters.taste} onChange={(taste) => change({ taste })} />
          {saved.settings.show !== 'zero' && <Chips<StrengthBand> label="Alcohol per drink" labels={STRENGTH_LABELS} value={filters.strength} onChange={(strength) => change({ strength })} />}
        </section>
      )}

      {!filtering && today && (
        <a className="today" href={`#/drink/${today.id}`} style={tint(today)}>
          <DrinkArt {...today} />
          <div>
            <p className="kicker">Drink of the day</p>
            <h2>{today.name}</h2>
            <p>{today.blurb}</p>
            <RatioBar analysis={analyseRecipe(today)} units={saved.settings.units} />
          </div>
        </a>
      )}

      <div className="section-head">
        <h2 aria-live="polite">{filtering ? `${found.length} ${found.length === 1 ? 'drink' : 'drinks'}` : `All ${found.length} drinks`}</h2>
        {filtering ? <button type="button" className="text-button" onClick={() => change(NO_FILTERS)}>Clear filters</button> : <a className="text-button" href="#/edit"><Icon name="plus" />Add your own</a>}
      </div>
      {found.length ? (
        <DrinkGrid recipes={found} />
      ) : filters.favourites && !favourites.size ? (
        <Empty title="No favorites yet">Tap the star on any drink to keep it here.</Empty>
      ) : (
        <Empty title="Nothing matches" action={<button type="button" className="button" onClick={() => change(NO_FILTERS)}>Clear filters</button>}>Try fewer words, or search for a single ingredient.</Empty>
      )}
    </Page>
  );
}
