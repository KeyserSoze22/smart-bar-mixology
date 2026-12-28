// ============================================================================
// TOP OF A RECIPE
// The picture, one line about the drink, and its numbers. Used by the recipe itself and
// by the card waiting under it, so one turns into the other without a jump.
// ============================================================================
import { GLASSES } from '../data/glassware';
import { METHOD_LABELS } from '../data/labels';
import { since } from '../data/originals';
import type { Recipe } from '../data/types';
import { listWords } from '../lib/steps';
import { analyseRecipe } from '../lib/strength';
import { DrinkArt } from './DrinkArt';
import { Stats, tint } from './ui';

export function RecipeHero({ recipe, waiting }: { recipe: Recipe; waiting?: boolean }) {
  return (
    <section className="hero" style={tint(recipe)} data-since={since(recipe.id)?.replace('c.', 'about')}>
      <DrinkArt {...recipe} crop orbit />
      <div>
        <p className="hero-facts">{METHOD_LABELS[recipe.method]}, {GLASSES[recipe.glass].name.toLowerCase()}</p>
        {recipe.blurb && <p className="lead">{recipe.blurb}</p>}
        {recipe.aka && <p className="small">Also called {listWords(recipe.aka)}</p>}
      </div>
      <Stats analysis={analyseRecipe(recipe)} waiting={waiting} />
    </section>
  );
}
