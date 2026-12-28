// ============================================================================
// "MAKE IT LIKE A BAR"
// A few tips for this one drink, folded away until someone wants them. On a drink from a
// menu they end with how to get closer to the bar's own version.
// ============================================================================
import type { Recipe } from '../data/types';
import { barTips, MATCH_IT } from '../lib/barTips';
import { Icon } from './ui';

export default function BarTips({ recipe, fromMenu = false }: { recipe: Recipe; fromMenu?: boolean }) {
  const tips = fromMenu ? [...barTips(recipe, 4), MATCH_IT] : barTips(recipe, 5);
  if (!tips.length) return null;
  return (
    <details className="bar-tips">
      <summary><Icon name="shake" />Make it like a bar</summary>
      <ul>
        {tips.map(({ title, text, link }) => <li key={title}><b>{title}</b> {text}{link && <> <a href={link}>How to make it</a></>}</li>)}
      </ul>
    </details>
  );
}
