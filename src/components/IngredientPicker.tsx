// ============================================================================
// CHOOSE AN INGREDIENT
// One list with a search box, for the recipe editor. What is on the shelf comes first.
// A product's name works too: it leads to the kind of thing that is in the bottle.
// ============================================================================
import { useMemo, useState } from 'react';
import { AISLE_LABELS, INGREDIENTS, ingredient } from '../data/ingredients';
import type { Aisle } from '../data/types';
import { tap } from '../lib/device';
import { t } from '../lib/language';
import { shelfId } from '../lib/match';
import { both, normalize } from '../lib/search';
import { useSaved, useSetOf } from '../state/store';
import { useProduct } from './products';
import { Icon, Sheet } from './ui';

interface Props {
  /** The one that is in the recipe now. */
  current?: string | undefined;
  onPick: (id: string) => void;
  /** Gets what was typed, as the name of a new ingredient. */
  onNew: (name: string) => void;
  onClose: () => void;
}

export default function IngredientPicker({ current, onPick, onNew, onClose }: Props) {
  const saved = useSaved();
  const have = useSetOf(saved.have);
  const zero = saved.settings.show === 'zero';
  const [query, setQuery] = useState('');
  const product = useProduct(query);

  const all = useMemo(() => [...Object.keys(INGREDIENTS), ...saved.items.map((i) => i.id)]
    .filter((id) => !(zero && ingredient(id).abv > 0))
    .sort((a, b) => t(ingredient(a).name).localeCompare(t(ingredient(b).name))), [saved.items, zero]);
  const typed = normalize(query);
  const starts = (id: string) => normalize(both(ingredient(id).name)).split(' ').some((word) => word.startsWith(typed));
  const named = typed ? all.filter((id) => normalize(both(ingredient(id).name)).includes(typed)).sort((a, b) => Number(starts(b)) - Number(starts(a))) : [];
  const found = [...new Set([...named, ...product.filter((id) => all.includes(id))])];
  const groups: [string, string[]][] = typed
    ? [['', found]]
    : [['On your shelf', all.filter((id) => have.has(shelfId(id)))], ...(Object.entries(AISLE_LABELS) as [Aisle, string][]).map(([aisle, label]): [string, string[]] => [label, all.filter((id) => ingredient(id).aisle === aisle)])];

  const pick = (id: string) => { tap(); onPick(id); };
  return (
    <Sheet title="Choose an ingredient" onClose={onClose} footer={<button type="button" className="button" onClick={() => onNew(query.trim())}><Icon name="plus" />Not in the list? Add your own</button>}>
      <div className="search find">
        <Icon name="search" />
        <input type="search" autoFocus value={query} placeholder="Gin, lime, a product name" aria-label="Find an ingredient" autoComplete="off" enterKeyHint="done" onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && typed && found[0]) { e.preventDefault(); pick(found[0]); } }} />
      </div>
      {groups.map(([label, ids]) => ids.length > 0 && (
        <section key={label} className="pick">
          {label && <h3>{label}</h3>}
          <ul className="index-rows">{ids.map((id) => <li key={id}><button type="button" aria-current={id === current || undefined} onClick={() => pick(id)}><span>{ingredient(id).name}</span>{have.has(shelfId(id)) && <Icon name="check" />}</button></li>)}</ul>
        </section>
      ))}
      {typed && found.length === 0 && <p role="status">No match. Try a more general word, or add it yourself.</p>}
    </Sheet>
  );
}
