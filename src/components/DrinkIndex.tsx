// ============================================================================
// DRINK INDEX
// Every drink as a compact line under its first letter, like the back of a book. The
// letters above stay in view, so any part of the list is one tap away.
// ============================================================================
import { BASE_LABELS } from '../data/labels';
import type { Recipe } from '../data/types';
import { fold } from '../lib/search';
import { useReady, useSaved } from '../state/store';
import { DrinkArt } from './DrinkArt';
import { Icon, inShort, tint } from './ui';

function Rows({ recipes }: { recipes: Recipe[] }) {
  const ready = useReady();
  const { favourites, settings } = useSaved();
  return (
    <ul className="index-rows">
      {recipes.map((r) => {
        const short = inShort(r, settings.show === 'zero');
        return (
          <li key={r.id}>
            <a href={`#/drink/${r.id}`} style={tint(r)}>
              <DrinkArt {...r} crop />
              <span><b>{r.name}</b><small>{r.base === 'none' ? short : `${BASE_LABELS[r.base]}, ${short.toLowerCase()}`}</small></span>
              {favourites.includes(r.id) && <span className="index-star" title="Favorite"><Icon name="star" filled /><span className="hidden">Favorite</span></span>}
              {ready.has(r.id) && <span className="index-ready" title="You have everything for this"><Icon name="check" /><span className="hidden">Ready to make</span></span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** `nameOf` gives the name a drink is sorted by. Without it there are no letters. */
export function DrinkIndex({ recipes, nameOf }: { recipes: Recipe[]; nameOf?: ((recipe: Recipe) => string) | undefined }) {
  if (!nameOf) return <Rows recipes={recipes} />;
  const groups = new Map<string, Recipe[]>();
  for (const r of recipes) {
    const letter = fold(nameOf(r))[0]!.toUpperCase();
    groups.set(letter, [...(groups.get(letter) ?? []), r]);
  }
  return (
    <div className="index">
      <nav className="letters" aria-label="Jump to a letter">
        {[...groups.keys()].map((letter) => <button key={letter} type="button" onClick={() => document.getElementById(`letter-${letter}`)?.scrollIntoView()}>{letter}</button>)}
      </nav>
      {[...groups].map(([letter, list]) => <section key={letter} id={`letter-${letter}`}><h3>{letter}</h3><Rows recipes={list} /></section>)}
    </div>
  );
}
