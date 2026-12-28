// ============================================================================
// PLAN A PARTY, THE HOST'S SIDE
// Says how many come, picks the drinks, and works out the rest: what to buy, how much
// ice, and what can be done before. Then the menu becomes a code that guests scan.
//
// The plan is the shopping list itself, so nothing has to be copied from one to the other.
// The rules are in lib/host.ts.
// ============================================================================
import { useMemo, useState } from 'react';
import { DrinkArt } from '../components/DrinkArt';
import { PictureSheet } from '../components/ShareSheet';
import { Qr, qrSquares } from '../components/Qr';
import { Icon, IconButton, inShort, Page, Stepper, toast, useSheet } from '../components/ui';
import { ingredient, inSentence } from '../data/ingredients';
import type { Recipe } from '../data/types';
import { drawMenu } from '../lib/card';
import { shareText, siteUrl, tap } from '../lib/device';
import { ZERO_EDITION } from '../lib/edition';
import { ahead, iceFor, MOST_DRINKS, nextPart, partOf, PARTS, partsFor, share, suggest, type Part } from '../lib/host';
import { learn } from '../lib/liking';
import { matchRecipe } from '../lib/match';
import { allZero, encodeMenu, MAX_ADDRESS, MAX_TITLE } from '../lib/party';
import { shoppingList, type MenuEntry } from '../lib/shopping';
import { formatVolume } from '../lib/units';
import { EACH, GUESTS } from '../state/saved';
import { actions, undoPoint, useDrinks, useRecipes, useSaved, useSetOf } from '../state/store';

/** Drinks to start with: bubbles, sour, and one without alcohol. */
const START = 3;
/** The line on the shopping list, so that a new number of guests replaces the old one. */
const ICE = /^Ice, about \d+ (lb|kg)$/;

export default function PartyPage() {
  const recipes = useRecipes();
  const drinks = useDrinks();
  const saved = useSaved();
  const have = useSetOf(saved.have);
  const { party, guests, each, settings: { units, show } } = saved;
  const zero = show === 'zero';
  const picture = useSheet();
  /** Suggestions that were turned down, so the next one is new. */
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const judge = useMemo(() => learn(recipes, saved.tried, saved.favourites), [recipes, saved.tried, saved.favourites]);

  const menu = useMemo(() => saved.menu.flatMap(({ id, servings }): MenuEntry[] => {
    const recipe = recipes.find((r) => r.id === id);
    return recipe ? [{ recipe, servings }] : [];
  }), [saved.menu, recipes]);
  const chosen = menu.map((m) => m.recipe);
  const total = guests * each;
  const planned = menu.reduce((sum, m) => sum + m.servings, 0);

  // --- Changing the plan --------------------------------------------------------
  /** Saves these drinks, sharing out the total in the proportions they have. */
  const plan = (entries: MenuEntry[], people = { guests, each }) => {
    const servings = share(entries.map((m) => m.servings), people.guests * people.each);
    actions.planParty({ ...people, menu: entries.map((m, i) => ({ id: m.recipe.id, servings: servings[i]! })) });
  };
  const find = (part: Part, others: readonly Recipe[], not = seen) => suggest(part, { recipes: drinks, have, chosen: others, seen: not, zero, judge });
  /** A new drink gets as much as the others have on average. */
  const usual = () => (menu.length ? planned / menu.length : 1);
  const start = () => {
    tap();
    const picks: Recipe[] = [];
    for (const part of partsFor(zero).slice(0, START)) {
      const pick = find(part, picks, new Set());
      if (pick) picks.push(pick);
    }
    plan(picks.map((recipe) => ({ recipe, servings: 1 })));
  };
  const add = (part = nextPart(chosen, zero)) => {
    tap();
    // Once all were seen, they come around again.
    const pick = find(part, chosen) ?? find(part, chosen, new Set());
    if (!pick) return toast('No other drink fits. Browse them all instead.');
    plan([...menu, { recipe: pick, servings: usual() }]);
  };
  const another = (recipe: Recipe) => {
    tap();
    const others = chosen.filter((r) => r !== recipe);
    const part = partOf(recipe, zero) ?? nextPart(others, zero);
    const turned = new Set([...seen, recipe.id]);
    const again = find(part, others, turned);
    const pick = again ?? find(part, others, new Set([recipe.id]));
    if (!pick) return toast('No other drink fits. Browse them all instead.');
    setSeen(again ? turned : new Set([recipe.id]));
    // It takes the same place with the same number, so nothing jumps.
    actions.planParty({ menu: menu.map((m) => ({ id: m.recipe === recipe ? pick.id : m.recipe.id, servings: m.servings })) });
  };
  const resize = (recipe: Recipe, servings: number) => {
    const undo = undoPoint('menu');
    actions.setServings(recipe.id, servings);
    if (servings === 0) toast(`${recipe.name} removed`, { label: 'Undo', run: undo });
  };

  // --- What it takes ------------------------------------------------------------
  const items = useMemo(() => shoppingList(menu, have, units), [menu, have, units]);
  const buy = items.filter((i) => !i.have || saved.low.includes(i.id)).length;
  const ice = `Ice, about ${iceFor(guests, units)} ${units === 'oz' ? 'lb' : 'kg'}`;
  const work = useMemo(() => ahead(menu), [menu]);
  const names = (list: Recipe[]) => list.map((r) => r.name).join(', ');
  const addIce = () => {
    tap();
    for (const old of saved.extras.filter((x) => ICE.test(x))) actions.removeExtra(old);
    actions.addExtra(ice);
    toast('Ice is on your list');
  };

  const people = (
    <section className="people">
      <div className="setting"><span>Guests</span><Stepper value={guests} {...{ min: GUESTS.least, max: GUESTS.most }} label="Guests" onChange={(n) => plan(menu, { guests: n, each })} /></div>
      <div className="setting"><span>Drinks each<small>Many hosts plan 2 for the first hour and 1 for each hour after. Leftovers keep</small></span><Stepper value={each} {...{ min: EACH.least, max: EACH.most }} label="Drinks each" onChange={(n) => plan(menu, { guests, each: n })} /></div>
    </section>
  );

  if (!menu.length) {
    return (
      <Page title="Plan a party" back>
        <div className="party">
          {people}
          <section className="panel empty">
            <h2>What will you pour?</h2>
            <p>{zero ? 'Get three drinks that go together' : 'Get one with bubbles, one that is sour and one without alcohol'}{have.size ? ', starting with what you have.' : '. Swap any you do not like.'}</p>
            <div className="inline">
              <button type="button" className="button primary" onClick={start}><Icon name="spark" />Suggest drinks</button>
              <a className="button" href="#/all">Choose them myself</a>
            </div>
          </section>
        </div>
      </Page>
    );
  }

  // --- The code -------------------------------------------------------------------
  const noAlcohol = allZero(chosen);
  const code = encodeMenu(party, chosen);
  const address = `${siteUrl(noAlcohol)}#/menu/${code}`;
  const title = party.trim() || 'Drinks menu';
  const send = async () => {
    const result = await shareText(title, `${title}\n\n${chosen.map((d) => d.name).join('\n')}\n\n${address}`);
    if (result === 'copied') toast('Menu copied');
    if (result === 'failed') toast('Could not share from this browser');
  };
  const note = (recipe: Recipe): string => {
    const { status, missing } = matchRecipe(recipe, have);
    if (!have.size) return inShort(recipe, zero);
    return status === 'missing' ? `To buy: ${missing.slice(0, 2).map(inSentence).join(', ')}${missing.length > 2 ? ' and more' : ''}` : status === 'swap' ? 'Works with a swap' : 'You have everything';
  };

  return (
    <Page title="Plan a party" back>
      <div className="columns">
        <div className="party">
          {people}
          <section>
            <div className="section-head"><h2>{chosen.length === 1 ? '1 drink' : `${chosen.length} drinks`}</h2><span className="small">{`${planned} to make`}</span></div>
            <ul className="plan">
              {menu.map(({ recipe, servings }) => {
                const part = partOf(recipe, zero);
                return (
                  <li key={recipe.id}>
                    <DrinkArt glass={recipe.glass} ice={recipe.ice} colors={recipe.colors} art={recipe.art} foam={recipe.foam} rim={recipe.rim} />
                    <a href={`#/drink/${recipe.id}`}><b>{recipe.name}</b><small>{note(recipe)}</small></a>
                    <IconButton icon="dice" label={`Another drink instead of ${recipe.name}`} onClick={() => another(recipe)} />
                    <small className="tag">{part && PARTS[part]}</small>
                    <Stepper value={servings} min={0} max={99} label={`${recipe.name} servings`} onChange={(n) => resize(recipe, n)} />
                  </li>
                );
              })}
            </ul>
            {planned !== total && <button type="button" className="button" onClick={() => { tap(); plan(menu); }}>{`Share out ${total} drinks`}</button>}
            <div className="inline">
              {chosen.length < MOST_DRINKS && <button type="button" className="button" onClick={() => add()}><Icon name="plus" />Suggest another</button>}
              <a className="button" href="#/all">Browse drinks</a>
            </div>
            {!zero && !chosen.some((r) => allZero([r])) && <div className="advice"><p>Nothing without alcohol yet. Someone always asks.</p><button type="button" className="text-button" onClick={() => add('zero')}><Icon name="plus" />Add one</button></div>}
          </section>

          <section>
            <h2>To buy</h2>
            <a className="panel nudge" href="#/list"><Icon name="list" /><span><b>{buy === 0 ? 'You already have everything' : buy === 1 ? '1 thing to buy' : `${buy} things to buy`}</b><small>{items.length > buy ? `${items.length - buy} already on your shelf` : 'See the shopping list'}</small></span><Icon name="next" /></a>
            <div className="setting"><span>{ice}<small>For drinks and for chilling bottles</small></span>{saved.extras.includes(ice) ? <span className="small">On your list</span> : <button type="button" className="button" onClick={addIce}>Add to the list</button>}</div>
          </section>
        </div>

        <div className="party">
          <section>
            <h2>Before they arrive</h2>
            <ol className="ahead">
              {(work.syrups.length > 0 || work.early.length > 0) && (
                <li><h3>The day before</h3><ul>
                  {work.syrups.map(({ id, oz }) => <li key={id}><b>{ingredient(id).name}</b>, <span>{formatVolume(oz, units)}</span></li>)}
                  {work.early.length > 0 && <li>Pitchers that keep: <b>{names(work.early)}</b></li>}
                  <li>Clean glasses, and space in the freezer</li>
                </ul></li>
              )}
              {(work.squeeze.length > 0 || work.sameDay.length > 0) && (
                <li><h3>The same day</h3><ul>
                  {work.squeeze.map(({ id, count }) => <li key={id}><span>Fruit to squeeze</span>: <b>{ingredient(id).name}</b> × {count}</li>)}
                  {work.sameDay.length > 0 && <li>Pitchers, 2 hours before: <b>{names(work.sameDay)}</b></li>}
                </ul></li>
              )}
              <li><h3>With the first guests</h3><ul>
                {work.bubbles.map((id) => <li key={id}><span>Straight into the glass</span>: <b>{ingredient(id).name}</b></li>)}
                {work.single.length > 0 && <li>Made one at a time: <b>{names(work.single)}</b></li>}
                <li>A jug of water where everyone can reach it</li>
              </ul></li>
            </ol>
            <p className="small">Open a drink to see its pitcher, with the right amount of water.</p>
          </section>

          <section>
            <h2>A menu for your guests</h2>
            <label className="field"><span>Title</span><input value={party} maxLength={MAX_TITLE} placeholder="Friday at ours" autoComplete="off" enterKeyHint="done" onChange={(e) => actions.setParty(e.target.value)} /></label>
            {address.length > MAX_ADDRESS ? (
              <div className="panel empty"><h3>Too many drinks for one code</h3><p>Phones struggle to read a code this full. Take a few drinks off your list.</p></div>
            ) : (
              <>
                <Qr text={address} label={`Code that opens the menu “${title}”`} />
                <p className="lead">Guests point their phone’s camera here. They need no app and no account.</p>
                <div className="inline">
                  <button type="button" className="button primary" onClick={() => void send()}><Icon name="share" />Send the menu</button>
                  <button type="button" className="button" onClick={picture.show}><Icon name="print" />As a picture</button>
                  <a className="button" href={`#/menu/${code}`}>See it as a guest</a>
                </div>
              </>
            )}
            <p className="small">The menu is inside the code, so it is not uploaded anywhere. Guests see names, ingredients and common allergens, never your notes or prices. If you change your list, share the new code.</p>
            {noAlcohol && !ZERO_EDITION && <p className="small">There is no alcohol on this menu, so guests are not asked their age.</p>}
          </section>
        </div>
      </div>
      {picture.open && <PictureSheet title={title} file="party-menu.png" alt={`Picture of the menu “${title}” with its code`} draw={() => drawMenu(title, chosen, qrSquares(address))} onClose={picture.close} />}
    </Page>
  );
}
