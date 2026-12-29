// ============================================================================
// LIST: the drinks you plan to make, and one combined shopping list
// ============================================================================
import { useMemo, useState } from 'react';
import { CostLine } from '../components/Cost';
import { Examples } from '../components/brands';
import { BarHalves } from '../components/Halves';
import { Empty, Icon, Page, Stepper, Switch, toast } from '../components/ui';
import { AISLE_LABELS, ingredient } from '../data/ingredients';
import { LEVEL_LABELS } from '../data/labels';
import type { Aisle } from '../data/types';
import { copyText, shareText, tap } from '../lib/device';
import { listAsText, shoppingList, type MenuEntry } from '../lib/shopping';
import { actions, levelOf, undoPoint, useRecipes, useSaved, useSetOf } from '../state/store';

export function List() {
  const recipes = useRecipes();
  const saved = useSaved();
  const have = useSetOf(saved.have);
  const ticked = useSetOf(saved.ticked);
  const [hideOwned, setHideOwned] = useState(true);
  const [extra, setExtra] = useState('');

  const menu = useMemo(() => saved.menu.flatMap(({ id, servings }): MenuEntry[] => {
    const recipe = recipes.find((r) => r.id === id);
    return recipe ? [{ recipe, servings }] : [];
  }), [saved.menu, recipes]);
  const everything = useMemo(() => shoppingList(menu, have, saved.settings.units), [menu, have, saved.settings.units]);
  /** Owned, but nearly empty, so it is bought as well. */
  const buying = (i: { id: string; have: boolean }) => !i.have || saved.low.includes(i.id);
  const items = hideOwned ? everything.filter(buying) : everything;
  const owned = everything.length - everything.filter(buying).length;
  /** Low or used up, and not already asked for by a drink above. */
  const restock = [...saved.out, ...saved.low].filter((id) => !items.some((i) => i.id === id));

  // Copy only what is still to buy, one plain line each.
  const toBuy = () => listAsText([...[...items, ...restock.map((id) => ({ id, name: ingredient(id).name, buy: '' }))].filter((i) => !ticked.has(i.id)), ...saved.extras.filter((x) => !ticked.has(`+${x}`)).map((name) => ({ name, buy: '' }))]);
  const copy = async () => toast((await copyText(toBuy())) ? 'List copied' : 'Could not copy from this browser');
  const share = async () => {
    if ((await shareText('Shopping list', toBuy())) === 'copied') toast('List copied');
  };
  const everyId = [...items.map((i) => i.id), ...restock, ...saved.extras.map((x) => `+${x}`)];
  const doneCount = everyId.filter((id) => ticked.has(id)).length;
  // Ticked ingredients can go straight onto the shelf after shopping.
  const boughtIds = [...items.filter(buying).map((i) => i.id), ...restock].filter((id) => ticked.has(id));
  const putAway = () => {
    tap();
    const undo = undoPoint('have', 'low', 'out', 'ticked');
    actions.bought(boughtIds);
    toast(boughtIds.length === 1 ? `${ingredient(boughtIds[0]!).name} is in your bar` : `${boughtIds.length} items are in your bar`, { label: 'Undo', run: undo });
  };
  const clear = () => {
    const undo = undoPoint('menu', 'ticked', 'extras', 'low', 'out');
    actions.clearList();
    toast('List cleared', { label: 'Undo', run: undo });
  };
  const resize = (recipe: MenuEntry['recipe'], servings: number) => {
    const undo = undoPoint('menu');
    actions.setServings(recipe.id, servings);
    if (servings === 0) toast(`${recipe.name} removed`, { label: 'Undo', run: undo });
  };
  const skip = (id: string) => {
    const undo = undoPoint('low', 'out');
    actions.skipRestock(id);
    toast(`${ingredient(id).name} removed`, { label: 'Undo', run: undo });
  };
  const empty = menu.length === 0 && saved.extras.length === 0 && restock.length === 0;

  const row = (id: string, name: string, detail: string, onRemove?: () => void) => (
    <li key={id} data-done={ticked.has(id)}>
      <label><input type="checkbox" checked={ticked.has(id)} onChange={() => { tap(); actions.toggleTicked(id); }} /><span>{name}<Examples of={id} /></span>{detail && <small>{detail}</small>}</label>
      {onRemove && <button type="button" className="icon-button" aria-label={`Remove ${name}`} onClick={onRemove}><Icon name="close" /></button>}
    </li>
  );

  return (
    <Page title="Shopping list" actions={!empty && <button type="button" className="button quiet" onClick={clear}>Clear</button>}>
      <BarHalves value="list" />
      {menu.length === 0 ? (
        <Empty title="Plan some drinks" action={<a className="button primary" href="#/all">Browse drinks</a>}>Open a drink and tap “Add to shopping list”. The ingredients are added up here.</Empty>
      ) : (
        <section>
          <div className="section-head">
            <h2>Drinks to make</h2>
            <a className="text-button" href="#/party"><Icon name="qr" />Plan a party</a>
          </div>
          <ul className="menu">
            {menu.map(({ recipe, servings }) => (
              <li key={recipe.id}>
                <a href={`#/drink/${recipe.id}`}>{recipe.name}</a>
                <Stepper value={servings} min={0} max={99} label={`${recipe.name} servings`} onChange={(n) => resize(recipe, n)} />
              </li>
            ))}
          </ul>
          <CostLine entries={menu} />
        </section>
      )}

      <section>
        <div className="section-head">
          <h2>Shopping list</h2>
          {!empty && <div className="inline"><button type="button" className="text-button" onClick={() => void copy()}><Icon name="copy" />Copy</button><button type="button" className="text-button" onClick={() => void share()}><Icon name="share" />Share</button></div>}
        </div>
        {everyId.length > 0 && (
          <div className="progress">
            <div className="progress-track" aria-hidden="true"><i style={{ width: `${(doneCount / everyId.length) * 100}%` }} /></div>
            <span className="small">{doneCount === everyId.length ? 'All done' : `${doneCount} of ${everyId.length}`}</span>
          </div>
        )}
        {boughtIds.length > 0 && <button type="button" className="button" onClick={putAway}><Icon name="bar" />Put {boughtIds.length} ticked {boughtIds.length === 1 ? 'item' : 'items'} in my bar</button>}
        {owned > 0 && <Switch label="Hide what is in my bar" hint={`${owned} already on your shelf`} checked={hideOwned} onChange={setHideOwned} />}
        {(Object.entries(AISLE_LABELS) as [Aisle, string][]).map(([aisle, label]) => {
          const group = items.filter((i) => i.aisle === aisle);
          return group.length > 0 && (
            <div className="aisle" key={aisle}>
              <h3>{label}</h3>
              <ul className="shop">{group.map((i) => row(i.id, i.name, [i.buy, i.uses && `${i.uses} used`].filter(Boolean).join(', ')))}</ul>
            </div>
          );
        })}
        {menu.length > 0 && items.length === 0 && <p>You already have everything. Nice.</p>}

        {restock.length > 0 && (
          <div className="aisle">
            <h3>To restock</h3>
            <ul className="shop">{restock.map((id) => row(id, ingredient(id).name, LEVEL_LABELS[levelOf(saved, id)], () => skip(id)))}</ul>
          </div>
        )}

        <div className="aisle">
          <h3>Anything else</h3>
          <ul className="shop">{saved.extras.map((name) => row(`+${name}`, name, '', () => actions.removeExtra(name)))}</ul>
          <form className="add" onSubmit={(e) => { e.preventDefault(); if (extra.trim()) actions.addExtra(extra); setExtra(''); }}>
            <input value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={60} placeholder="Ice, napkins, snacks" aria-label="Add another item" enterKeyHint="done" />
            <button type="submit" className="button">Add</button>
          </form>
        </div>
      </section>
    </Page>
  );
}
