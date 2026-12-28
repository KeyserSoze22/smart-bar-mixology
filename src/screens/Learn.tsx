// ============================================================================
// LEARN: an index of guides, and one guide at a time
// ============================================================================
import { DiceButton } from '../components/Dice';
import { DrinkArt } from '../components/DrinkArt';
import { Empty, Page, tint } from '../components/ui';
import { guidesFor } from '../data/guides';
import type { Recipe } from '../data/types';
import { RECIPES } from '../data/recipes';
import { useSettings } from '../state/store';

/** Drinks that stand for a guide. */
const COVERS: Record<string, string> = { ratios: 'daiquiri', history: 'old-fashioned', 'zero-proof': 'basil-lemon-smash', fixes: 'whiskey-sour', techniques: 'mint-julep', syrups: 'jack-rose', glasses: 'dry-martini', sensible: 'gin-tonic' };
const coverOf = (guide: string): Recipe => RECIPES.find((r) => r.id === COVERS[guide]) ?? RECIPES[0]!;

export default function Learn({ topic }: { topic: string }) {
  const guides = guidesFor(useSettings().show === 'zero');
  if (!topic) {
    return (
      <Page title="Learn" actions={<DiceButton />}>
        <p className="lead">Short answers for when your hands are wet.</p>
        <div className="spirits guides">
          {guides.map((g) => (
            <a key={g.id} className="spirit" href={`#/learn/${g.id}`} style={tint(coverOf(g.id))}><span><b>{g.title}</b><small>{g.summary}</small></span><DrinkArt {...coverOf(g.id)} crop /></a>
          ))}
        </div>
      </Page>
    );
  }
  const guide = guides.find((g) => g.id === topic);
  if (!guide) return <Page title="Guide not found" back><Empty title="That guide is not here" action={<a className="button" href="#/learn">See all guides</a>}>It may have been renamed.</Empty></Page>;
  return (
    <Page title={guide.title} back actions={<DiceButton />}>
      <div className="entries">
        {guide.entries.map((e) => (
          <section key={e.title}>
            <h2>{e.title}{e.tag && <span className="tag">{e.tag}</span>}</h2>
            <p>{e.text}</p>
            {e.points && <ul>{e.points.map((p) => <li key={p}>{p}</li>)}</ul>}
          </section>
        ))}
      </div>
    </Page>
  );
}
