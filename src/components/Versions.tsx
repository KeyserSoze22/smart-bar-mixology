// ============================================================================
// THE VERSIONS OF ONE DRINK
// A stack of cards under the picture: the original and everything made from it. Tap one
// to swap to it, and choose the main one.
// ============================================================================
import type { ReactNode } from 'react';
import type { Recipe } from '../data/types';
import { tap } from '../lib/device';
import { ownName, stackOf, topOf, versionsOf } from '../lib/versions';
import { startDraft } from '../state/draft';
import { go, swap } from '../state/router';
import { actions, newName, undoPoint, useRecipes, useSaved } from '../state/store';
import type { Card, Side } from './Deck';
import { DrinkArt } from './DrinkArt';
import { Icon, tint, toast } from './ui';

/** Makes a version the card on top, with a way back. */
export function makeMain(recipe: Recipe): void {
  const undo = undoPoint('main');
  tap();
  actions.setMain(stackOf(recipe), recipe.id);
  toast(`${recipe.name} is the main one now`, { label: 'Undo', run: undo });
}

/** `deal` plays the card swap of the page this is on. */
export function Versions({ recipe, deal, children }: { recipe: Recipe; deal: (side: Side, card: Card) => void; children: ReactNode }) {
  const recipes = useRecipes();
  const { main } = useSaved();
  const versions = versionsOf(recipe, recipes);
  const at = versions.findIndex((r) => r.id === recipe.id);
  /** Takes this drink's place in the history, so Back leaves the whole stack. */
  const card = (version: Recipe): Card => ({ recipe: version, open: () => swap(`/drink/${version.id}`) });
  const top = topOf(versions, main);
  /** Opens a copy in the editor, ready to be named. The original stays as it is. */
  const make = () => {
    startDraft({ ...recipe, from: stackOf(recipe), name: newName(ownName(recipe, recipes)) });
    go('/edit/new');
  };
  const isTop = top.id === recipe.id;
  if (versions.length < 2) return <div className="start">{children}<button type="button" className="button" onClick={make}><Icon name="copy" />My own version</button></div>;
  return (
    <section className="versions" aria-labelledby="versions">
      <div className="section-head">
        <h2 id="versions">Versions</h2>
        <button type="button" className="text-button" onClick={make}><Icon name="plus" />New version</button>
      </div>
      <div className="scroller shelf">
        {versions.map((v, i) => (
          <button key={v.id} type="button" className="version" style={tint(v)} aria-pressed={v.id === recipe.id} onClick={() => { if (i !== at) deal(i > at ? 'next' : 'back', card(v)); }}>
            <DrinkArt {...v} crop />
            <span><b>{v.name}</b><small>{v.from ? 'Yours' : 'Original'}{v.id === top.id && ', main one'}</small></span>
          </button>
        ))}
      </div>
      <div className="start">{children}{!isTop && <button type="button" className="button" onClick={() => makeMain(recipe)}><Icon name="check" />Make it the main one</button>}</div>
    </section>
  );
}
