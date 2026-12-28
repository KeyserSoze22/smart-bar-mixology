// ============================================================================
// MY BAR: tick what you own, see what you can make, and what to buy next
// ============================================================================
import { lazy, Suspense, useMemo, useState } from 'react';
import { PriceSheet } from '../components/Cost';
import { BarHalves } from '../components/Halves';
import { StockSheet } from '../components/Stock';
import { DrinkGrid, Empty, Icon, Page, toast, useSheet } from '../components/ui';
import { useProduct } from '../components/products';
import { AISLE_LABELS, ingredient, inSentence } from '../data/ingredients';
import { LEVEL_LABELS } from '../data/labels';
import type { Aisle, OwnItem, Recipe } from '../data/types';
import { packOf } from '../lib/cost';
import { tap } from '../lib/device';
import { lastBarView, rememberBarView, type BarView } from '../lib/barView';
import { bestNextBuys, matchRecipe, shelfId, STOCKABLE, type Match } from '../lib/match';
import { both, normalize } from '../lib/search';
import { actions, levelOf, undoPoint, useDrinks, useSaved, useSetOf } from '../state/store';

const ItemSheet = lazy(() => import('../components/ItemSheet'));

/** Only what most homes really have. Everything else is easier to tick than to find and untick. */
const STARTER = ['vodka', 'gin', 'white-rum', 'tequila', 'bourbon', 'soda-water', 'cola', 'lime', 'lemon', 'orange', 'honey-syrup', 'hot-coffee'];
const ZERO_STARTER = ['soda-water', 'cola', 'lime', 'lemon', 'orange', 'apple-cider', 'black-tea', 'honey-syrup', 'milk', 'hot-coffee'];

type Tab = 'ready' | 'swap' | 'one';
export function MyBar() {
  const recipes = useDrinks();
  const saved = useSaved();
  const have = useSetOf(saved.have);
  const [query, setQuery] = useState('');
  const [chosen, setTab] = useState<Tab | null>(null);
  const [view, setViewState] = useState(lastBarView);
  const setView = (next: BarView) => {
    rememberBarView(next);
    setViewState(next);
  };
  const zero = saved.settings.show === 'zero';
  const empty = have.size === 0;
  const prices = useSheet();
  const stock = useSheet();
  const adding = useSheet();
  /** The own ingredient that is being changed, or null for a new one. */
  const [changing, setChanging] = useState<OwnItem | null>(null);
  const levels = [saved.low.length && `${saved.low.length} low`, saved.out.length && `${saved.out.length} used up`].filter(Boolean).join(', ');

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
  const own = saved.items.filter((i) => !(zero && i.abv > 0)).sort((a, b) => a.name.localeCompare(b.name));
  const all = [...STOCKABLE.filter((id) => !(zero && ingredient(id).abv > 0)), ...own.map((i) => i.id)];
  const priced = all.filter((id) => have.has(id) && packOf(id));
  // A few are in no recipe here. They show once they are ticked or looked for.
  const listed = new Set([...useful, ...own.map((i) => i.id), ...(query.trim() ? all : saved.have)]);
  /** A product's name leads to what is in the bottle. */
  const product = useProduct(query).map(shelfId);
  const shelf = all.filter((id) => listed.has(id) && (product.includes(id) || normalize(both(ingredient(id).name)).includes(normalize(query))));

  /** Ticks an ingredient and says how many drinks that opened up. */
  const toggle = (id: string) => {
    tap();
    const next = new Set(have);
    if (!next.delete(id)) next.add(id);
    const gained = recipes.filter((r) => matchRecipe(r, next).status === 'ready').length - groups.ready.length;
    actions.toggleHave(id);
    if (gained > 0) toast(`${ingredient(id).name}: ${gained} more ${gained === 1 ? 'drink' : 'drinks'} ready`);
  };
  const edit = (item: OwnItem | null) => {
    tap();
    setChanging(item);
    adding.show();
  };
  /** After the sheet: a new one is ticked by now, and one that was there already gets ticked here. */
  const added = (id: string) => {
    adding.close();
    setView('shelf');
    setQuery('');
    if (!changing) actions.addHave([shelfId(id)]);
    toast(changing ? 'Saved' : `${ingredient(shelfId(id)).name} is on your shelf`);
  };
  /** Ticks the usual things and opens the shelf, to add the rest or untick what is not there. */
  const startShelf = () => {
    tap();
    const undo = undoPoint('have');
    const usual = (zero ? ZERO_STARTER : STARTER).filter((id) => useful.has(id));
    actions.addHave(usual);
    setView('shelf');
    toast(`${usual.length} common things ticked. Add or remove any below`, { label: 'Undo', run: undo });
  };
  const clear = () => {
    const undo = undoPoint('have', 'low', 'out');
    actions.clearHave();
    toast('Shelf cleared', { label: 'Undo', run: undo });
  };

  const noteFor = (recipe: Recipe): string | undefined => {
    const m = matches.get(recipe)!;
    if (tab === 'swap') return `Use ${inSentence(m.swaps[0]!.use)} for ${inSentence(m.swaps[0]!.need)}`;
    if (tab === 'one') return `Needs ${inSentence(m.missing[0]!)}`;
    return undefined;
  };

  return (
    <Page title="My bar" actions={<>{!empty && view === 'shelf' && <>{priced.length > 0 && <button type="button" className="text-button" onClick={prices.show}><Icon name="tag" />Prices</button>}<button type="button" className="button quiet" onClick={clear}>Clear</button></>}</>}>
      {prices.open && <PriceSheet ids={priced} onClose={prices.close} />}
      <BarHalves value={empty ? 'shelf' : view} onView={setView} />
      {empty && (
        <Empty title="What is on your shelf?" action={<div className="inline">{!zero && <a className="button primary" href="#/scan/bottles"><Icon name="camera" />Scan my bottles</a>}<button type="button" className={zero ? 'button primary' : 'button'} onClick={startShelf}>Start with the basics</button></div>}>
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
                    <button type="button" className="button" onClick={() => toggle(id)}>I have it</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {stock.open && <StockSheet onClose={stock.close} />}
      {adding.open && <Suspense fallback={null}><ItemSheet item={changing ?? undefined} name={query.trim()} use="Tick it" onShelf onClose={adding.close} onDone={added} /></Suspense>}
      {(empty || view === 'shelf') && <section aria-label="Your shelf">
        {(!empty || levels) && <button type="button" className="panel nudge" aria-haspopup="dialog" onClick={stock.show}><Icon name="bar" /><span><b>Anything running low?</b><small>{levels ? `${levels}, on your shopping list` : 'Mark it, and it goes on your shopping list.'}</small></span><Icon name="next" /></button>}
        <div className="search">
          <Icon name="search" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find an ingredient" aria-label="Find an ingredient" autoComplete="off" />
        </div>
        <fieldset className="chips">
          <legend>Added by you</legend>
          <div>
            {own.map((i) => <button key={i.id} type="button" className="chip" aria-haspopup="dialog" aria-label={`Change ${i.name}`} onClick={() => edit(i)}><Icon name="edit" />{i.name}</button>)}
            <button type="button" className="chip" aria-haspopup="dialog" onClick={() => edit(null)}><Icon name="plus" />{shelf.length === 0 ? `Add ${query.trim()}` : 'Add an ingredient'}</button>
            {!zero && !empty && <a className="chip" href="#/scan/bottles"><Icon name="camera" />Scan bottles</a>}
          </div>
        </fieldset>
        {(Object.entries(AISLE_LABELS) as [Aisle, string][]).map(([aisle, label]) => {
          const items = shelf.filter((id) => ingredient(id).aisle === aisle);
          return items.length > 0 && (
            <fieldset className="chips" key={aisle}>
              <legend>{label}</legend>
              <div>{items.map((id) => <button key={id} type="button" className="chip" aria-pressed={have.has(id)} onClick={() => toggle(id)}>{have.has(id) && <Icon name="check" />}{ingredient(id).name}{levelOf(saved, id) !== 'full' && <small> {LEVEL_LABELS[levelOf(saved, id)].toLowerCase()}</small>}</button>)}</div>
            </fieldset>
          );
        })}
        {shelf.length === 0 && <Empty title="No match">Try a more general word, such as “rum” or “bitters”, or add it yourself.</Empty>}
      </section>}
    </Page>
  );
}
