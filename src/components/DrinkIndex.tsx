// ============================================================================
// DRINK INDEX
// Every drink as a compact line under its first letter, like the back of a book. The
// letters above stay in view, so any part of the list is one tap away.
// ============================================================================
import { memo, startTransition, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { BASE_LABELS } from '../data/labels';
import type { Recipe } from '../data/types';
import { fold } from '../lib/search';
import { useReady, useSaved } from '../state/store';
import { DrinkArt } from './DrinkArt';
import { Icon, inShort, tint } from './ui';

/** Drawing one drink takes about a tenth of a millisecond, 200 of them a visible pause. */
const Row = memo(function Row({ recipe: r, zero, favourite, ready }: { recipe: Recipe; zero: boolean; favourite: boolean; ready: boolean }) {
  const short = inShort(r, zero);
  return (
    <li>
      <a href={`#/drink/${r.id}`} style={tint(r)}>
        <DrinkArt {...r} crop />
        <span><b>{r.name}</b><small>{r.base === 'none' ? short : `${BASE_LABELS[r.base]}, ${short.toLowerCase()}`}</small></span>
        {favourite && <span className="index-star" title="Favorite"><Icon name="star" filled /><span className="hidden">Favorite</span></span>}
        {ready && <span className="index-ready" title="You have everything for this"><Icon name="check" /><span className="hidden">Ready to make</span></span>}
      </a>
    </li>
  );
});

export function Rows({ recipes }: { recipes: Recipe[] }) {
  const ready = useReady();
  const { favourites, settings } = useSaved();
  return (
    <ul className="index-rows">
      {recipes.map((r) => <Row key={r.id} recipe={r} zero={settings.show === 'zero'} favourite={favourites.includes(r.id)} ready={ready.has(r.id)} />)}
    </ul>
  );
}

/** `nameOf` gives the name a drink is sorted by. Without it there are no letters. */
/** Drinks drawn before the screen appears: more than fit on it. */
const FIRST = 24;

export function DrinkIndex({ recipes, nameOf }: { recipes: Recipe[]; nameOf?: ((recipe: Recipe) => string) | undefined }) {
  // Coming back, all of it must be there at once, or the old place in the list is missing.
  const [all, setAll] = useState(() => document.documentElement.dataset.nav === 'back');
  useEffect(() => startTransition(() => setAll(true)), []);
  const drawn = all ? recipes : recipes.slice(0, FIRST);
  if (!nameOf) return <Rows recipes={drawn} />;
  const letterOf = (r: Recipe) => fold(nameOf(r))[0]!.toUpperCase();
  const letters = [...new Set(recipes.map(letterOf))];
  const groups = new Map<string, Recipe[]>();
  for (const r of drawn) {
    const letter = letterOf(r);
    groups.set(letter, [...(groups.get(letter) ?? []), r]);
  }
  /** Someone quick may tap a letter that is not drawn yet. */
  const jump = (letter: string) => {
    if (!all) flushSync(() => setAll(true));
    document.getElementById(`letter-${letter}`)?.scrollIntoView();
  };
  return (
    <div className="index">
      <nav className="letters" aria-label="Jump to a letter">
        {letters.map((letter) => <button key={letter} type="button" onClick={() => jump(letter)}>{letter}</button>)}
      </nav>
      {[...groups].map(([letter, list]) => <section key={letter} id={`letter-${letter}`}><h3>{letter}</h3><Rows recipes={list} /></section>)}
    </div>
  );
}
