// ============================================================================
// HOME
// A place to start, not a list. It is made of widgets that the person can arrange, change
// and add in Settings (HomeEditor.tsx); widgets.ts has the standard ones. Every drink is one
// tap away under "All" (Drinks.tsx), and typing in the search box above searches everything.
// ============================================================================
import { Fragment, useMemo, type ReactNode } from 'react';
import { RandomHistory, useDice } from '../components/Dice';
import { Rows } from '../components/DrinkIndex';
import { DrinkArt } from '../components/DrinkArt';
import { DrinkCard, Empty, Icon, RatioBar, tint, tintOf, useSheet, type IconName } from '../components/ui';
import { ingredient } from '../data/ingredients';
import { BASE_LABELS, NEED_LABELS, STYLE_LABELS } from '../data/labels';
import type { Recipe } from '../data/types';
import { apkUrl, install, useInstallMethod } from '../lib/device';
import { shoppingList } from '../lib/shopping';
import { analyseRecipe } from '../lib/strength';
import { drinkOfTheDay, STANDARD, TILES, todayPool, USUAL_MOST, usualTitle, type TileId, type Widget } from '../lib/widgets';
import { today, useHomeDrinks } from '../state/home';
import { actions, useSaved, useSetOf, useSettings } from '../state/store';

export function greeting(hour = new Date().getHours()): string {
  return hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening';
}

const drinks = (n: number): string => `${n} ${n === 1 ? 'drink' : 'drinks'}`;

/** A heading with a row to slide sideways, and a way to see all of it. */
function Row({ title, more, children }: { title: string; more?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="section-head"><h2>{title}</h2>{more}</div>
      <div className="scroller shelf">{children}</div>
    </section>
  );
}

function Tile({ icon, color, title, children, href, onClick }: { icon: IconName; color: string; title: string; children: ReactNode; href?: string; onClick?: () => void }) {
  const inside = <><Icon name={icon} /><b>{title}</b><small>{children}</small></>;
  return href ? <a className="tile" style={tintOf(color)} href={href}>{inside}</a> : <button type="button" className="tile" style={tintOf(color)} onClick={onClick}>{inside}</button>;
}

/** In a phone's browser, the bars around the page are what makes it feel less like an app. */
function InstallCard() {
  const how = useInstallMethod();
  if (!useSettings().offer || (how !== 'button' && how !== 'ios' && !(how === 'none' && apkUrl))) return null;
  return (
    <section className="panel install">
      <h2>Use it like an app</h2>
      <p>{how === 'ios' ? 'Tap Share in your browser, then Add to Home Screen. It opens full screen and works offline.' : 'It opens full screen from your home screen, and works offline.'}</p>
      <div className="inline">
        {how === 'button' && <button type="button" className="button primary" onClick={install}><Icon name="plus" />Install</button>}
        {apkUrl && <a className="button" href={apkUrl}>Get the Android app</a>}
        <button type="button" className="button quiet" onClick={() => actions.set({ offer: false })}>{how === 'ios' ? 'Got it' : 'Not now'}</button>
      </div>
    </section>
  );
}

/** One drink across the whole width: the drink of the day, or one the person chose. */
function Big({ recipe, kicker }: { recipe: Recipe; kicker: string }) {
  const { units } = useSettings();
  return (
    <a className="today" href={`#/drink/${recipe.id}`} style={tint(recipe)}>
      <DrinkArt {...recipe} orbit />
      <div>
        <p className="kicker">{kicker}</p>
        <h2>{recipe.name}</h2>
        <p>{recipe.blurb}</p>
        <RatioBar analysis={analyseRecipe(recipe)} units={units} />
      </div>
    </a>
  );
}

/** The first things still to buy, for the drinks on the list and what ran out. */
function Shopping({ title, every }: { title: string; every: Recipe[] }) {
  const { menu, have, low, out, extras, ticked, settings } = useSaved();
  const shelf = useSetOf(have);
  const buy = useMemo(() => {
    const items = shoppingList(menu.flatMap(({ id, servings }) => { const recipe = every.find((r) => r.id === id); return recipe ? [{ recipe, servings }] : []; }), shelf, settings.units);
    const ids = new Set([...items.filter((i) => !i.have || low.includes(i.id)).map((i) => i.id), ...out, ...low]);
    return [...[...ids].filter((id) => !ticked.includes(id)).map((id) => ingredient(id).name), ...extras.filter((x) => !ticked.includes(`+${x}`))];
  }, [menu, every, shelf, settings.units, low, out, extras, ticked]);
  return (
    <a className="panel nudge" href="#/list">
      <Icon name="list" />
      <span><b>{title}</b><small>{buy.length ? `${buy.slice(0, 4).join(', ')}${buy.length > 4 ? ` and ${buy.length - 4} more` : ''}` : 'Nothing to buy'}</small></span>
      <Icon name="next" />
    </a>
  );
}

export function Home() {
  const drinksHere = useHomeDrinks();
  const { recipes, every, ready, of, because } = drinksHere;
  const { home, settings, rolled, favourites, tried } = useSaved();
  const roll = useDice({});
  const history = useSheet();
  const day = today();
  const zero = settings.show === 'zero';
  const widgets = home ?? STANDARD;
  const can = ready.size ? recipes.filter((r) => ready.has(r.id)).length : 0;

  // --- Shortcuts --------------------------------------------------------------
  const tiles: Record<TileId, { icon: IconName; color: string; text: string; href?: string }> = {
    random: { icon: 'dice', color: '#8a5cff', text: 'Swipe through random drinks' },
    can: { icon: 'bar', color: '#2fbf8f', text: can ? `${drinks(can)} right now` : 'Tick what you have', href: can ? '#/all/ready' : '#/bar' },
    scan: { icon: 'camera', color: '#f0669a', text: 'Menu, recipe, bottles', href: '#/scan' },
    edit: { icon: 'plus', color: '#f0669a', text: 'Save a family recipe', href: '#/edit' },
    party: { icon: 'qr', color: '#f0a040', text: 'Drinks, shopping, menu', href: '#/party' },
    bar: { icon: 'bar', color: '#36a7d8', text: 'What is on your shelf', href: '#/bar' },
    list: { icon: 'list', color: '#5fb84a', text: 'What to buy', href: '#/list' },
    lab: { icon: 'lab', color: '#c65cff', text: 'Build a drink by its ratio', href: '#/lab' },
    learn: { icon: 'learn', color: '#5a8cff', text: 'Short guides', href: '#/learn' },
    taste: { icon: 'star', color: '#e6b93c', text: 'What the app has learned', href: '#/taste' },
    sky: { icon: 'spark', color: '#7a7dff', text: 'A star for each drink tried', href: '#/sky' },
  };

  // --- Groups with a picture ----------------------------------------------------
  /** The word in the address, its name, and its drinks. */
  const groups = (labels: Record<string, string>) =>
    Object.entries(labels).flatMap(([word, name]) => {
      const list = of(word);
      return list.length > 1 ? [{ word, name, count: drinks(list.length), cover: list[0]! }] : [];
    });

  // --- One widget -----------------------------------------------------------------
  const draw = (w: Widget): ReactNode => {
    const title = w.title?.trim() || usualTitle(w);
    switch (w.kind) {
      case 'today': {
        const { pool, fromBar } = todayPool(w.of, recipes, ready, favourites, tried);
        const star = drinkOfTheDay(pool, day);
        return star && <Big recipe={star} kicker={fromBar ? `${title}, from your bar` : title} />;
      }
      case 'drink': {
        const recipe = every.find((r) => r.id === w.drink);
        return recipe && <Big recipe={recipe} kicker={title} />;
      }
      case 'tiles': {
        // Without alcohol there is no menu to read; adding an own recipe takes its place.
        const shown = [...new Set((w.tiles ?? []).map((t) => (zero && t === 'scan' ? 'edit' : t)))].filter((t) => !(zero && t === 'lab'));
        return shown.length > 0 && (
          <div className="tiles">
            {shown.map((t) => { const { icon, color, text, href } = tiles[t]; return <Tile key={t} icon={icon} color={color} title={TILES[t]} {...(href ? { href } : { onClick: () => roll() })}>{text}</Tile>; })}
          </div>
        );
      }
      case 'shopping':
        return <Shopping title={title} every={every} />;
      case 'moods':
        return (
          <Row title={title}>
            {groups({ ...STYLE_LABELS, few: NEED_LABELS.few, noshaker: NEED_LABELS.noshaker }).map(({ word, name, count, cover }) => (
              <article key={word} className="card" style={tint(cover)}><a href={`#/all/${word}`}><DrinkArt {...cover} /><h3>{name}</h3><p>{count}</p></a></article>
            ))}
          </Row>
        );
      case 'bases': {
        const bases = groups(BASE_LABELS);
        return bases.length > 1 && (
          <section>
            <div className="section-head"><h2>{title}</h2></div>
            <div className="spirits">
              {bases.map(({ word, name, count, cover }) => <a key={word} className="spirit" style={tint(cover)} href={`#/all/${word}`}><span><b>{name}</b><small>{count}</small></span><DrinkArt {...cover} crop /></a>)}
            </div>
          </section>
        );
      }
      case 'drinks': {
        const word = w.of ?? '';
        const list = of(word).slice(0, w.most ?? USUAL_MOST);
        if (word === 'likely' && !list.length) return <a className="panel nudge" href="#/taste"><Icon name="star" /><span><b>What do you like?</b><small>Rate three drinks you know, and the app points out others for you.</small></span><Icon name="next" /></a>;
        if (list.length < (word === 'recent' ? 2 : 1)) return null;
        const more = word === 'recent'
          ? rolled.length > 0 && <button type="button" className="text-button" aria-haspopup="dialog" onClick={history.show}><Icon name="history" />Random history</button>
          : <a className="text-button" href={word === 'likely' ? '#/taste' : `#/all/${word}`}>{word === 'likely' ? 'Your taste' : 'See all'}</a>;
        if (w.look === 'list') return <section><div className="section-head"><h2>{title}</h2>{more}</div><Rows recipes={list} /></section>;
        return (
          <Row title={title} more={more}>
            {list.map((r) => (w.look === 'small'
              ? <a key={r.id} className="recent" href={`#/drink/${r.id}`} style={tint(r)}><DrinkArt {...r} crop /><span>{r.name}</span></a>
              : <DrinkCard key={r.id} recipe={r} {...(word === 'likely' && because.get(r.id) ? { note: `Like the ${because.get(r.id)}` } : {})} />))}
            {word === 'mine' && w.look !== 'small' && <a className="add-card" href="#/edit"><Icon name="plus" />New recipe</a>}
          </Row>
        );
      }
    }
  };

  const offerAfter = Math.min(1, widgets.length - 1);
  return (
    <>
      {widgets.map((w, i) => <Fragment key={w.id}>{draw(w)}{i === offerAfter && <InstallCard />}</Fragment>)}
      {!widgets.length && <Empty title="An empty page">Search above, or add something to look at.</Empty>}
      {history.open && <RandomHistory onClose={history.close} />}
      <a className="button" href="#/all">See all {drinks(recipes.length)}, A to Z</a>
      <a className="text-button" href="#/arrange"><Icon name="edit" />Change this page</a>
    </>
  );
}
