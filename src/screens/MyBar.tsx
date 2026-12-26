// ============================================================================
// MY BAR: tick what you own, see what you can make, and what to buy next
// ============================================================================
import { useMemo, useState } from 'react';
import { Choice, ConfirmButton, DrinkGrid, Empty, Icon, Page } from '../components/ui';
import { AISLE_LABELS, ingredient, inSentence } from '../data/ingredients';
import type { Aisle, Recipe } from '../data/types';
import { tap } from '../lib/device';
import { bestNextBuys, matchRecipe, shelfId, STOCKABLE, type Match } from '../lib/match';
import { fold } from '../lib/search';
import { actions, useRecipes, useSaved, useSetOf } from '../state/store';

/** A sensible first shelf: it covers most classics without much expense. */
const STARTER = ['gin', 'white-rum', 'bourbon', 'tequila', 'orange-liqueur', 'sweet-vermouth', 'dry-vermouth', 'aromatic-bitters', 'lime', 'lemon', 'mint', 'soda-water', 'honey-syrup', 'egg-white'];
const ZERO_STARTER = ['lime', 'lemon', 'orange', 'mint', 'cucumber', 'soda-water', 'ginger-beer', 'grenadine', 'honey-syrup', 'pineapple-juice', 'black-tea'];

type Tab = 'ready' | 'swap' | 'one';
type View = 'drinks' | 'shelf';
/** Remembered while the app is open, so a recipe returns you to the same view. */
let lastView: View = 'drinks';

export function MyBar() {
  const recipes = useRecipes();
  const saved = useSaved();
  const have = useSetOf(saved.have);
  const [query, setQuery] = useState('');
  const [chosen, setTab] = useState<Tab | null>(null);
  const [view, setViewState] = useState<View>(lastView);
  const setView = (next: View) => {
    lastView = next;
    setViewState(next);
  };
  const zero = saved.settings.show === 'zero';
  const empty = have.size === 0;

  // --- What can be made ----------------------------------------------------
  const matches = useMemo(() => new Map<Recipe, Match>(recipes.map((r) => [r, matchRecipe(r, have)])), [recipes, have]);
  const pick = (test: (m: Match) => boolean) => recipes.filter((r) => test(matches.get(r)!));
  const groups: Record<Tab, Recipe[]> = {
    ready: pick((m) => m.status === 'ready'),
    swap: pick((m) => m.status === 'swap'),
    one: pick((m) => m.missing.length === 1),
  };
  const nextBuys = useMemo(() => (have.size ? bestNextBuys(recipes, have) : []), [recipes, have]);
  // Open on the first tab with something in it until the person chooses.
  const tab = chosen ?? (['ready', 'swap', 'one'] as const).find((t) => groups[t].length) ?? 'ready';

  // --- The shelf -----------------------------------------------------------
  const useful = useMemo(() => new Set(recipes.flatMap((r) => r.lines.map((l) => shelfId(l.id)))), [recipes]);
  const shelf = STOCKABLE.filter((id) => useful.has(id) && fold(ingredient(id).name).includes(fold(query.trim())));

  const noteFor = (recipe: Recipe): string | undefined => {
    const m = matches.get(recipe)!;
    if (tab === 'swap') return `Use ${inSentence(m.swaps[0]!.use)} for ${inSentence(m.swaps[0]!.need)}`;
    if (tab === 'one') return `Needs ${inSentence(m.missing[0]!)}`;
    return undefined;
  };

  return (
    <Page title="My bar" actions={!empty && view === 'shelf' && <ConfirmButton label="Clear" confirm="Clear all?" onConfirm={actions.clearHave} />}>
      {!empty && <Choice<View> label="View" value={view} options={[['drinks', 'What I can make'], ['shelf', `My shelf (${saved.have.length})`]]} onChange={setView} />}
      {empty && (
        <Empty title="What is on your shelf?" action={<button type="button" className="button primary" onClick={() => { tap(); actions.addHave(zero ? ZERO_STARTER : STARTER); setView('shelf'); }}>Start with the basics</button>}>
          Tick what you have below and every drink you can make appears here. Sugar, salt and water are assumed.
        </Empty>
      )}
      {!empty && view === 'drinks' && (
        <>
          <div className="tabs-row" role="group" aria-label="Drinks you can make">
            {([['ready', 'Ready'], ['swap', 'With a swap'], ['one', 'One away']] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}><b>{groups[key].length}</b>{label}</button>
            ))}
          </div>
          {groups[tab].length ? <DrinkGrid recipes={groups[tab]} note={noteFor} /> : <Empty title="None yet">{tab === 'ready' ? 'Add a few more ingredients to your shelf, or look under “One away”.' : 'Try one of the other tabs.'}</Empty>}

          {nextBuys.length > 0 && (
            <section>
              <h2>Best things to buy next</h2>
              <ul className="buys">
                {nextBuys.map(({ id, unlocks }) => (
                  <li key={id}>
                    <div><b>{ingredient(id).name}</b><small>Unlocks {unlocks.length} {unlocks.length === 1 ? 'drink' : 'drinks'}: {unlocks.slice(0, 3).map((r) => r.name).join(', ')}{unlocks.length > 3 ? ' and more' : ''}</small></div>
                    <button type="button" className="button" onClick={() => { tap(); actions.toggleHave(id); }}>I have it</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {(empty || view === 'shelf') && <section aria-label="Your shelf">
        <div className="search">
          <Icon name="search" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find an ingredient" aria-label="Find an ingredient" autoComplete="off" />
        </div>
        {(Object.entries(AISLE_LABELS) as [Aisle, string][]).map(([aisle, label]) => {
          const items = shelf.filter((id) => ingredient(id).aisle === aisle);
          return items.length > 0 && (
            <fieldset className="chips" key={aisle}>
              <legend>{label}</legend>
              <div>{items.map((id) => <button key={id} type="button" className="chip" aria-pressed={have.has(id)} onClick={() => { tap(); actions.toggleHave(id); }}>{have.has(id) && <Icon name="check" />}{ingredient(id).name}</button>)}</div>
            </fieldset>
          );
        })}
        {shelf.length === 0 && <Empty title="No match">Try a more general word, such as “rum” or “bitters”.</Empty>}
      </section>}
    </Page>
  );
}
