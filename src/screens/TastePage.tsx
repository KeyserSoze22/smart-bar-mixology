// ============================================================================
// YOUR TASTE
// Rate a few drinks you know, and see what the app thinks you would like. The answers are
// the same as "Have you tried it?" on a drink's page, so they also light stars in your sky.
// ============================================================================
import { useState } from 'react';
import { DrinkArt } from '../components/DrinkArt';
import { Choice, DrinkGrid, Page, tint } from '../components/ui';
import { VERDICT_LABELS } from '../data/labels';
import { tap } from '../lib/device';
import { ENOUGH } from '../lib/liking';
import type { Verdict } from '../state/saved';
import { actions, useDrinks, useRecipes, useSaved } from '../state/store';
import { useTaste } from '../state/taste';

/** Drinks most people have met, as different from each other as possible. */
const KNOWN = ['margarita', 'old-fashioned', 'mojito', 'espresso-martini', 'aperitivo-spritz', 'gin-tonic', 'negroni', 'pina-colada', 'whiskey-sour', 'moscow-mule', 'white-russian', 'dry-martini', 'cosmopolitan', 'manhattan', 'bloody-mary', 'daiquiri'];
const FIRST = 8;

export default function TastePage() {
  const recipes = useRecipes();
  const drinks = useDrinks();
  const { tried, favourites } = useSaved();
  const taste = useTaste();
  const [all, setAll] = useState(false);
  const familiar = KNOWN.flatMap((id) => recipes.find((r) => r.id === id) ?? []);
  // Without alcohol there are few famous names, so any will do, a style at a time.
  const list = familiar.length >= ENOUGH ? familiar : recipes.filter((r, i) => recipes.findIndex((x) => x.style === r.style) === i || i % 4 === 0);
  const picks = taste?.picks(drinks, 6) ?? [];
  const why = new Map(picks.map(({ recipe, because }) => [recipe, `Like the ${because!.name}`]));
  const missing = ENOUGH - (taste?.ratings ?? recipes.filter((r) => tried[r.id] || favourites.includes(r.id)).length);

  return (
    <Page title="Your taste" back>
      <p className="lead">Rate drinks you know, and the app points out others you would probably like, also on a menu you photograph. It is worked out on this device and stays here.</p>
      <p role="status" className={picks.length ? 'hidden' : undefined}>{missing > 0 ? `${missing} more to start.` : picks.length ? `${picks.length} drinks you would probably like` : 'Rate a few more, so it can tell what you like.'}</p>
      {picks.length > 0 && (
        <section>
          <div className="section-head"><h2>You would probably like</h2><a className="text-button" href="#/all/for-you">See all</a></div>
          <DrinkGrid recipes={picks.map((p) => p.recipe)} note={(r) => why.get(r)} />
        </section>
      )}
      <section>
        <h2>Drinks you may know</h2>
        <ul className="rate">
          {(all ? list : list.slice(0, FIRST)).map((r) => (
            <li key={r.id} style={tint(r)}>
              <DrinkArt {...r} crop />
              <a href={`#/drink/${r.id}`}>{r.name}</a>
              <Choice<Verdict | 'none'> label={`Your answer for ${r.name}`} value={tried[r.id] ?? 'none'} options={Object.entries(VERDICT_LABELS) as [Verdict, string][]} onChange={(answer) => { tap(); actions.setTried(r.id, answer === tried[r.id] || answer === 'none' ? null : answer); }} />
            </li>
          ))}
        </ul>
        {!all && list.length > FIRST && <button type="button" className="button" onClick={() => setAll(true)}>Show more</button>}
      </section>
      <p className="small">Every drink’s page has the same question, under “Have you tried it?”.</p>
    </Page>
  );
}
