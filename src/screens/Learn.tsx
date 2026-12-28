// ============================================================================
// LEARN: an index of guides, a search through all of them, and one guide at a time
// An entry is more than text: it can start a timer, lead to drinks to try it with, and put
// something homemade on the shelf.
// ============================================================================
import { useState } from 'react';
import { DrinkArt } from '../components/DrinkArt';
import { LearnHalves } from '../components/Halves';
import { Empty, Icon, Page, StepTimer, tint, toast } from '../components/ui';
import { guidesFor, type Entry, type Guide } from '../data/guides';
import { ingredient } from '../data/ingredients';
import type { Recipe } from '../data/types';
import { RECIPES } from '../data/recipes';
import { tap } from '../lib/device';
import { inUnits } from '../lib/guideText';
import { both, normalize } from '../lib/search';
import { actions, useDrinks, useSaved } from '../state/store';

/** Drinks that stand for a guide. */
const COVERS: Record<string, string> = { ratios: 'daiquiri', history: 'old-fashioned', 'zero-proof': 'basil-lemon-smash', fixes: 'whiskey-sour', techniques: 'mint-julep', syrups: 'jack-rose', glasses: 'dry-martini', sensible: 'gin-tonic', bottles: 'negroni', tools: 'moscow-mule', measures: 'sidecar', keeping: 'mojito', party: 'red-sangria', words: 'manhattan' };
/** Cosmic Zero has no drinks with alcohol to show. */
const ZERO_COVERS: Record<string, string> = { fixes: 'black-tea-sour', techniques: 'mint-lime-cooler', syrups: 'cherry-ginger-fizz', glasses: 'hibiscus-sour', tools: 'ginger-lime-mule', measures: 'iced-tea-lemonade', keeping: 'cucumber-lime-cooler', party: 'sunrise-punch' };
const coverOf = (guide: string, zero: boolean): Recipe => RECIPES.find((r) => r.id === ((zero && ZERO_COVERS[guide]) || COVERS[guide])) ?? RECIPES[0]!;
const place = (title: string): string => `about-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

/** This many drinks are offered for something homemade. */
const TRY = 3;

function Text({ entry: e, from }: { entry: Entry; from?: Guide }) {
  const { settings, have } = useSaved();
  const drinks = useDrinks();
  const made = e.makes && ingredient(e.makes);
  const tries = e.makes ? drinks.filter((r) => r.lines.some((l) => l.id === e.makes)).slice(0, TRY) : (e.drinks ?? []).flatMap((id) => drinks.find((r) => r.id === id) ?? []);
  const ticked = Boolean(e.makes && have.includes(e.makes));
  return (
    <section id={place(e.title)}>
      <h2>{e.title}{e.tag && <span className="tag">{inUnits(e.tag, settings.units)}</span>}</h2>
      <p>{inUnits(e.text, settings.units)}</p>
      {e.points && <ul>{e.points.map((p) => <li key={p}>{p}</li>)}</ul>}
      {(tries.length > 0 || e.seconds || made) && (
        <div className="inline entry-more">
          {e.seconds && <StepTimer seconds={e.seconds} motion={e.title === 'Stir' ? 'stir' : 'shake'} onDone={() => toast('Time is up')} />}
          {e.makes && made && !made.staple && <button type="button" className="chip" aria-pressed={ticked} onClick={() => { tap(); actions.toggleHave(e.makes!); }}><Icon name={ticked ? 'check' : 'plus'} />On my shelf</button>}
          {tries.map((r) => <a key={r.id} className="chip" href={`#/drink/${r.id}`}>{r.name}</a>)}
        </div>
      )}
      {from && <a className="text-button" href={`#/learn/${from.id}`}>{from.title}<Icon name="next" /></a>}
    </section>
  );
}

function Index({ guides, zero }: { guides: Guide[]; zero: boolean }) {
  const [text, setText] = useState('');
  const words = normalize(text).split(' ').filter(Boolean);
  const found = words.length ? guides.flatMap((guide) => guide.entries.flatMap((entry) => {
    const [title, all] = [normalize(both(entry.title)), normalize([entry.title, entry.text, entry.tag, guide.title, ...(entry.points ?? [])].map((x) => both(x ?? '')).join(' '))];
    return words.every((w) => all.includes(w)) ? [{ guide, entry, rank: words.every((w) => title.includes(w)) ? 0 : 1 }] : [];
  })).sort((a, b) => a.rank - b.rank) : [];
  return (
    <Page title="Learn">
      {!zero && <LearnHalves value="learn" />}
      <div className="search">
        <Icon name="search" />
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder="Foam, vermouth, too sweet" aria-label="Search the guides" enterKeyHint="search" />
      </div>
      {!words.length ? (
        <div className="spirits guides">
          {guides.map((g) => <a key={g.id} className="spirit" href={`#/learn/${g.id}`} style={tint(coverOf(g.id, zero))}><span><b>{g.title}</b><small>{g.summary}</small></span><DrinkArt {...coverOf(g.id, zero)} crop /></a>)}
        </div>
      ) : found.length ? <>
        <p className="small" role="status">{found.length === 1 ? '1 answer' : `${found.length} answers`}</p>
        <div className="entries">{found.map(({ guide, entry }) => <Text key={`${guide.id} ${entry.title}`} entry={entry} from={guide} />)}</div>
      </> : <Empty title="Nothing found" action={<button type="button" className="button" onClick={() => setText('')}>See all guides</button>}>Try one short word, such as ice or honey.</Empty>}
    </Page>
  );
}

/** Guides longer than this get a row of buttons to jump down. */
const LONG = 6;

export default function Learn({ topic }: { topic: string }) {
  const zero = useSaved().settings.show === 'zero';
  const guides = guidesFor(zero);
  if (!topic) return <Index guides={guides} zero={zero} />;
  const at = guides.findIndex((g) => g.id === topic);
  const guide = guides[at];
  if (!guide) return <Page title="Guide not found" back><Empty title="That guide is not here" action={<a className="button" href="#/learn">See all guides</a>}>It may have been renamed.</Empty></Page>;
  const next = guides[(at + 1) % guides.length]!;
  return (
    <Page title={guide.title} back>
      {guide.entries.length > LONG && (
        <nav className="scroller" aria-label="In this guide">
          {guide.entries.map((e) => <button key={e.title} type="button" className="chip" onClick={() => document.getElementById(place(e.title))?.scrollIntoView({ block: 'start' })}>{e.title}</button>)}
        </nav>
      )}
      <div className="entries">{guide.entries.map((e) => <Text key={e.title} entry={e} />)}</div>
      <a className="panel nudge" href={`#/learn/${next.id}`}><Icon name="learn" /><span><small>Next guide</small><b>{next.title}</b></span><Icon name="next" /></a>
    </Page>
  );
}
