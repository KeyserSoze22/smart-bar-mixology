// ============================================================================
// OWN INGREDIENT: add one that is not in the list, change it or remove it
// The kind and the closest match say how it behaves in a drink: how sweet or sour it is,
// what it can stand in for, and which allergens it has. The strength counts toward the
// alcohol in a drink, so it is always asked.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { AISLE_LABELS, INGREDIENTS, ingredient, isFizzy } from '../data/ingredients';
import type { Aisle, IngredientId, OwnItem } from '../data/types';
import { tap } from '../lib/device';
import { itemNamed, kindFrom } from '../lib/items';
import { newId } from '../lib/names';
import { actions, useSaved } from '../state/store';
import { Icon, Sheet, Switch, toast } from './ui';
import { t } from '../lib/language';

const IDS = Object.keys(INGREDIENTS) as IngredientId[];
/** Strengths to start from, when nothing in the list is close. */
const USUAL: Partial<Record<Aisle, number>> = { spirits: 40, liqueurs: 25, wine: 12, bitters: 40 };

interface Props {
  /** Left out for a new one. */
  item?: OwnItem;
  /** What was typed in the search box. */
  name?: string;
  /** What the button for one that exists already does: "Tick it". */
  use: string;
  /** New ones go on the shelf at once. */
  onShelf?: boolean;
  onClose: () => void;
  /** Gets the ingredient that was saved, or the one that already had this name. */
  onDone: (id: string) => void;
}

export default function ItemSheet({ item, name: typed = '', use, onShelf, onClose, onDone }: Props) {
  const { items, custom, settings } = useSaved();
  const zero = settings.show === 'zero';
  const [name, setName] = useState(item?.name ?? typed);
  const [chosen, setAisle] = useState<Aisle | ''>(item?.aisle ?? '');
  const [like, setLike] = useState<IngredientId | ''>(item?.like ?? '');
  /** null until it is typed: until then it follows the kind. */
  const [abv, setAbv] = useState<string | null>(item ? String(item.abv) : null);
  const [fizzy, setFizzy] = useState(item?.fizzy ?? false);
  const [problem, setProblem] = useState('');
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => box.current?.focus(), []);

  const fits = (id: string) => !zero || ingredient(id).abv === 0;
  const aisles = (Object.entries(AISLE_LABELS) as [Aisle, string][]).filter(([a]) => IDS.some((id) => ingredient(id).aisle === a && fits(id)));
  // Until it is chosen, the name may tell. If not, it is asked: a wrong kind means wrong alcohol.
  const told = kindFrom(name);
  const aisle = chosen || (told && aisles.some(([a]) => a === told) ? told : '');
  const close = IDS.filter((id) => ingredient(id).aisle === aisle && fits(id)).sort((a, b) => t(ingredient(a).name).localeCompare(t(ingredient(b).name)));
  const strength = zero ? '0' : (abv ?? String(like ? ingredient(like).abv : aisle ? (USUAL[aisle] ?? 0) : ''));
  const bubbles = Boolean(like) && isFizzy(like);

  // --- One thing, one name --------------------------------------------------
  const twin = name.trim() ? itemNamed(name, items, item?.id) : undefined;
  const twinIs = twin && ingredient(twin);
  const usable = twinIs && !item && fits(twin) && !(onShelf && twinIs.staple);
  const usedIn = item ? custom.filter((r) => r.lines.some((l) => l.id === item.id)).map((r) => r.name) : [];

  const save = () => {
    if (!/[\p{L}\p{N}]/u.test(name)) return setProblem('Give it a name.');
    if (twin) return;
    if (!aisle) return setProblem('Choose what kind of thing it is.');
    const percent = Number(strength.replace(',', '.'));
    if (!strength.trim() || !(percent >= 0 && percent <= 95)) return setProblem('Type how much alcohol it has, from 0 to 95.');
    tap();
    const { id } = actions.saveItem({ id: item?.id ?? newId('x', name), name: name.trim(), aisle, abv: percent, ...(like ? { like } : {}), ...(fizzy && !bubbles ? { fizzy } : {}) }, onShelf && !item);
    onDone(id);
  };
  const remove = () => {
    if (!item) return;
    tap();
    toast(`${item.name} removed`, { label: 'Undo', run: actions.deleteItem(item) });
    onClose();
  };

  return (
    <Sheet title={item ? 'Change ingredient' : 'Add an ingredient'} onClose={onClose} footer={<button type="submit" form="own-item" className="button primary" disabled={Boolean(twin)}>{item ? 'Save' : 'Add it'}</button>}>
      <form id="own-item" className="own-item" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <label className="field"><span>Name</span><input ref={box} value={name} maxLength={40} autoComplete="off" onChange={(e) => { setName(e.target.value); setProblem(''); }} /></label>
        {twinIs && (
          <div className="panel twin" role="status">
            <p>{!fits(twin) ? `${twinIs.name} has alcohol, so it is not used here.` : onShelf && twinIs.staple ? `${twinIs.name} always counts as there. No need to add it.` : `${twinIs.name} is already in the list.`}</p>
            {usable && <button type="button" className="button" onClick={() => { tap(); onDone(twin); }}>{use}</button>}
          </div>
        )}
        <label className="field"><span>Kind</span>
          <select value={aisle} onChange={(e) => { setAisle(e.target.value as Aisle); setLike(''); setProblem(''); }}>{!aisle && <option value="">Choose</option>}{aisles.map(([a, label]) => <option key={a} value={a}>{label}</option>)}</select>
        </label>
        <label className="field"><span>Closest to</span>
          <select value={like} disabled={!aisle} onChange={(e) => setLike(e.target.value as IngredientId | '')}><option value="">Nothing in the list</option>{close.map((id) => <option key={id} value={id}>{ingredient(id).name}</option>)}</select>
          <small>It can then stand in for it in recipes.</small>
        </label>
        {!zero && (
          <label className="field"><span>Alcohol, %</span><input value={strength} inputMode="decimal" maxLength={5} autoComplete="off" onChange={(e) => { setAbv(e.target.value.replace(/[^\d.,]/g, '')); setProblem(''); }} /><small>It is on the label. 0 means none.</small></label>
        )}
        {!bubbles && (aisle === 'mixers' || aisle === 'wine') && <Switch label="It is fizzy" hint="Fizzy things are never shaken" checked={fizzy} onChange={setFizzy} />}
        {problem && <p className="problem" role="alert">{problem}</p>}
        {item && (usedIn.length ? <p className="small">Used in {usedIn.slice(0, 3).join(', ')}{usedIn.length > 3 ? ' and more' : ''}, so it cannot be removed.</p> : <button type="button" className="button quiet" onClick={remove}><Icon name="close" />Remove it</button>)}
      </form>
    </Sheet>
  );
}
