// ============================================================================
// ABOUT THE INGREDIENTS OF A DRINK
// For each: what to look for, a brand or two as an example, and what can stand in.
// Opened from a recipe. Fetched when it is first opened.
// ============================================================================
import { ingredient, inSentence } from '../data/ingredients';
import type { Recipe } from '../data/types';
import { listWords } from '../lib/steps';
import { shelfId } from '../lib/match';
import { Examples } from './brands';
import { Sheet } from './ui';

export default function AboutIngredients({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const ids = [...new Set(recipe.lines.map((l) => shelfId(l.id)))];
  return (
    <Sheet title="About the ingredients" onClose={onClose} footer={<button type="button" className="button primary" onClick={onClose}>Done</button>}>
      <ul className="about-list">
        {ids.map((id) => {
          const { name, about, subs = [] } = ingredient(id);
          return (
            <li key={id}>
              <b>{name}</b>
              {about && <span>{about}</span>}
              <Examples of={id} />
              {subs.length > 0 && <small>Instead: {listWords(subs.map(inSentence))}</small>}
            </li>
          );
        })}
      </ul>
      <p className="small">Any bottle of the same style works. Brand names are only examples, and no company pays to be here.</p>
    </Sheet>
  );
}
