// ============================================================================
// HOW MUCH IS LEFT: enough, low or used up
// Set on the shelf, or right after mixing, when you notice it. Whatever is low or used up
// is on the shopping list until it is bought.
// ============================================================================
import { useState } from 'react';
import { ingredient } from '../data/ingredients';
import { LEVEL_LABELS } from '../data/labels';
import type { Recipe } from '../data/types';
import { tap } from '../lib/device';
import { shelfId, STOCKABLE } from '../lib/match';
import { actions, levelOf, useSaved, type Level } from '../state/store';
import { Choice, Sheet } from './ui';

const LEVELS = Object.entries(LEVEL_LABELS) as [Level, string][];

/** Everything on the shelf, with how much is left. */
export function StockSheet({ onClose }: { onClose: () => void }) {
  const saved = useSaved();
  // Fixed while the sheet is open, so a row stays put when its bottle is used up.
  const [ids] = useState(() => [...STOCKABLE, ...saved.items.map((i) => i.id)].filter((id) => saved.have.includes(id) || saved.out.includes(id)));
  return (
    <Sheet title="Anything running low?" onClose={onClose} footer={<button type="button" className="button primary" onClick={onClose}>Done</button>}>
      <p>What is low or used up goes on your shopping list.</p>
      <ul className="levels">
        {ids.map((id) => (
          <li key={id}>
            {ingredient(id).name}
            <Choice<Level> label={`How much ${ingredient(id).name} is left`} value={levelOf(saved, id)} options={LEVELS} onChange={(level) => { tap(); actions.setLevel(id, level); }} />
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** After mixing: one tap for low, two for used up, three to take it back. */
export function StockChips({ recipe }: { recipe: Recipe }) {
  const saved = useSaved();
  const [ids] = useState(() => [...new Set(recipe.lines.map((l) => shelfId(l.id)))].filter((id) => saved.have.includes(id)));
  if (!ids.length) return null;
  return (
    <>
      <p className="small">Running low? Tap it once. Used up? Tap it twice.</p>
      <div className="stock-chips">
        {ids.map((id) => {
          const level = levelOf(saved, id);
          const next: Level = level === 'full' ? 'low' : level === 'low' ? 'out' : 'full';
          return <button key={id} type="button" className="chip" data-level={level} onClick={() => { tap(); actions.setLevel(id, next); }}>{ingredient(id).name}{level !== 'full' && `: ${LEVEL_LABELS[level].toLowerCase()}`}</button>;
        })}
      </div>
    </>
  );
}
