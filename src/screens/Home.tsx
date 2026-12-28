// ============================================================================
// HOME
// A place to start, not a list: the drink of the day, four things to do, and a few
// short rows to browse. Every drink is one tap away under "All" (Drinks.tsx), and
// typing in the search box above searches everything.
// ============================================================================
import type { ReactNode } from 'react';
import { RandomHistory, useDice } from '../components/Dice';
import { DrinkArt } from '../components/DrinkArt';
import { DrinkCard, Icon, RatioBar, tint, tintOf, useSheet, type IconName } from '../components/ui';
import { BASE_LABELS, NEED_LABELS, STYLE_LABELS } from '../data/labels';
import { install, useInstallMethod } from '../lib/device';
import { filterRecipes, startWith } from '../lib/search';
import { analyseRecipe } from '../lib/strength';
import { actions, useDrinks, useReady, useRecipes, useSaved, useSettings } from '../state/store';
import { useTaste } from '../state/taste';

/** Counts days, so that what is on show changes at midnight and not on every visit. */
function today(): number {
  const now = new Date();
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
}
/** Starts a list somewhere else each day, or A to C would always be in front. */
const turned = <T,>(list: T[], by: number): T[] => [...list.slice(by % list.length), ...list.slice(0, by % list.length)];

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
  if (!useSettings().offer || (how !== 'button' && how !== 'ios')) return null;
  return (
    <section className="panel install">
      <h2>Use it like an app</h2>
      <p>{how === 'ios' ? 'Tap Share in your browser, then Add to Home Screen. It opens full screen and works offline.' : 'It opens full screen from your home screen, and works offline.'}</p>
      <div className="inline">
        {how === 'button' && <button type="button" className="button primary" onClick={install}><Icon name="plus" />Install</button>}
        <button type="button" className="button quiet" onClick={() => actions.set({ offer: false })}>{how === 'ios' ? 'Got it' : 'Not now'}</button>
      </div>
    </section>
  );
}

export function Home() {
  const every = useRecipes();
  const recipes = useDrinks();
  const saved = useSaved();
  const ready = useReady();
  const roll = useDice({});
  const history = useSheet();
  const day = today();
  const likely = useTaste()?.picks(recipes, 10) ?? [];
  const zero = saved.settings.show === 'zero';

  const star = recipes[(day * 61) % recipes.length];
  const can = recipes.filter((r) => ready.has(r.id));
  const known = (ids: string[]) => ids.flatMap((id) => every.find((r) => r.id === id) ?? []);
  const recent = known(saved.recent).slice(0, 8);
  const favourites = known(saved.favourites);
  const mine = known(saved.custom.map((r) => r.id).reverse()); // the last one saved comes first
  const all = (word: string) => <a className="text-button" href={`#/all/${word}`}>See all</a>;

  /** Groups worth a picture: the word in the address, its name, and its drinks. */
  const groups = (labels: Record<string, string>) =>
    Object.entries(labels).flatMap(([word, name]) => {
      const list = filterRecipes(recipes, startWith(word), new Set(), ready);
      return list.length > 1 ? [{ word, name, count: drinks(list.length), cover: list[(day * 7) % list.length]! }] : [];
    });
  const spirits = groups(BASE_LABELS);

  return (
    <>
      {star && (
        <a className="today" href={`#/drink/${star.id}`} style={tint(star)}>
          <DrinkArt {...star} orbit />
          <div>
            <p className="kicker">Drink of the day</p>
            <h2>{star.name}</h2>
            <p>{star.blurb}</p>
            <RatioBar analysis={analyseRecipe(star)} units={saved.settings.units} />
          </div>
        </a>
      )}

      <div className="tiles">
        <Tile icon="dice" color="#8a5cff" title="Surprise me" onClick={() => roll()}>Swipe through random drinks</Tile>
        <Tile icon="bar" color="#2fbf8f" title="What can I make?" href={can.length ? '#/all/ready' : '#/bar'}>{can.length ? `${drinks(can.length)} right now` : 'Tick what you have'}</Tile>
        {zero
          ? <Tile icon="plus" color="#f0669a" title="Add your own" href="#/edit">Save a family recipe</Tile>
          : <Tile icon="camera" color="#f0669a" title="Read a menu" href="#/scan">From a photo or PDF</Tile>}
        <Tile icon="qr" color="#f0a040" title="Plan a party" href="#/party">One menu for every guest</Tile>
      </div>

      <InstallCard />

      {can.length > 0 && <Row title="Ready to make" more={all('ready')}>{turned(can, day * 5).slice(0, 10).map((r) => <DrinkCard key={r.id} recipe={r} />)}</Row>}
      {likely.length > 0 && <Row title="You would probably like" more={<a className="text-button" href="#/taste">Your taste</a>}>{likely.map(({ recipe, because }) => <DrinkCard key={recipe.id} recipe={recipe} note={`Like the ${because!.name}`} />)}</Row>}
      {mine.length > 0 && <Row title="Your recipes" more={all('mine')}>{mine.slice(0, 10).map((r) => <DrinkCard key={r.id} recipe={r} />)}<a className="add-card" href="#/edit"><Icon name="plus" />New recipe</a></Row>}
      {favourites.length > 0 && <Row title="Favorites" more={all('favorites')}>{favourites.slice(0, 10).map((r) => <DrinkCard key={r.id} recipe={r} />)}</Row>}

      {recent.length > 1 && (
        <Row title="Recent" more={saved.rolled.length > 0 && <button type="button" className="text-button" aria-haspopup="dialog" onClick={history.show}><Icon name="history" />Random history</button>}>
          {recent.map((r) => <a key={r.id} className="recent" href={`#/drink/${r.id}`} style={tint(r)}><DrinkArt {...r} crop /><span>{r.name}</span></a>)}
        </Row>
      )}
      {history.open && <RandomHistory onClose={history.close} />}

      <Row title="What sounds good?">
        {groups({ ...STYLE_LABELS, few: NEED_LABELS.few, noshaker: NEED_LABELS.noshaker }).map(({ word, name, count, cover }) => (
          <article key={word} className="card" style={tint(cover)}><a href={`#/all/${word}`}><DrinkArt {...cover} /><h3>{name}</h3><p>{count}</p></a></article>
        ))}
      </Row>

      {!likely.length && (
        <a className="panel ask-taste" href="#/taste"><Icon name="star" /><span><b>What do you like?</b><small>Rate three drinks you know, and the app points out others for you.</small></span><Icon name="next" /></a>
      )}

      {spirits.length > 1 && (
        <section>
          <div className="section-head"><h2>Pick a base</h2></div>
          <div className="spirits">
            {spirits.map(({ word, name, count, cover }) => <a key={word} className="spirit" style={tint(cover)} href={`#/all/${word}`}><span><b>{name}</b><small>{count}</small></span><DrinkArt {...cover} crop /></a>)}
          </div>
        </section>
      )}

      <a className="button" href="#/all">See all {drinks(recipes.length)}, A to Z</a>
    </>
  );
}
