// ============================================================================
// RECIPE EDITOR: write your own drink, or finish one started in the lab
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { DrinkArt } from '../components/DrinkArt';
import IngredientPicker from '../components/IngredientPicker';
import ItemSheet from '../components/ItemSheet';
import { BalanceMeter, Icon, Page, RatioBar, toast, tintOf, useSheet } from '../components/ui';
import { ingredient, isFizzy } from '../data/ingredients';
import { GLASSES } from '../data/glassware';
import { METHOD_LABELS, STYLE_LABELS } from '../data/labels';
import type { GlassId, Ice, IngredientId, Line, Method, Recipe, Style, Unit } from '../data/types';
import { makeMain } from '../components/Versions';
import { finishRecipe } from '../lib/own';
import { analyse, standardDrinks } from '../lib/strength';
import { currentDraft, finishDraft, unfinished } from '../state/draft';
import { actions, nameTaken, useSaved } from '../state/store';

const BLANK: Partial<Recipe> = { name: '', method: 'shake', style: 'sour', glass: 'coupe', ice: 'none', colors: ['#e2a63c'], garnish: '', blurb: '', lines: [{ id: 'gin', amount: 2, unit: 'oz' }, { id: 'lemon-juice', amount: 0.75, unit: 'oz' }, { id: 'simple-syrup', amount: 0.75, unit: 'oz' }] };
/** Volumes are stored in ounces but typed in the person's own units. */
const PER_OZ = { oz: 1, ml: 30, cl: 3 };
const BLANK_ZERO: Line[] = [{ id: 'lemon-juice', amount: 1, unit: 'oz' }, { id: 'simple-syrup', amount: 1, unit: 'oz' }, { id: 'soda-water', amount: 4, unit: 'oz', when: 'top' }];
const UNIT_LABELS: [Unit, string][] = [['dash', 'dashes'], ['barspoon', 'barspoons'], ['leaf', 'leaves'], ['slice', 'slices'], ['piece', 'pieces'], ['pinch', 'pinches']];
const ICE_LABELS: Record<Ice, string> = { none: 'No ice', cubes: 'Ice cubes', large: 'One large cube', crushed: 'Crushed ice', blended: 'Blended' };

/**
 * A number box that keeps exactly what was typed. Without its own text, "0.05"
 * would lose its zero on the way, because 0 counts as empty.
 */
function AmountInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const shown = value ? String(Number(value.toFixed(3))) : '';
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input
      aria-label={label}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      maxLength={7}
      value={typed ?? shown}
      onChange={(e) => {
        const text = e.target.value.replace(',', '.').replace(/[^\d.]/g, '');
        setTyped(text);
        onChange(Number(text) || 0);
      }}
      onBlur={() => setTyped(null)}
    />
  );
}

function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (value: T) => void }) {
  return (
    <label className="field"><span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>{(Object.entries(options) as [T, string][]).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
    </label>
  );
}

/** An amount that suits most drinks, to start from. */
function usual(id: string, first: boolean): Omit<Line, 'id'> {
  const { aisle, role, abv } = ingredient(id);
  if (aisle === 'bitters') return { amount: 2, unit: 'dash' };
  if (aisle === 'pantry') return { amount: 1, unit: 'pinch' };
  if (role === 'sour' || aisle === 'syrups') return { amount: 0.75, unit: 'oz' };
  if (isFizzy(id)) return { amount: 3, unit: 'oz' };
  if (aisle === 'fresh' && abv === 0) return { amount: 1, unit: 'piece' };
  return { amount: aisle === 'spirits' && first ? 2 : 1, unit: 'oz' };
}

export default function Editor({ id }: { id: string }) {
  const { custom, settings } = useSaved();
  const sheet = useSheet();
  /** The line an ingredient is being chosen for. One past the last is a new line. */
  const [at, setAt] = useState(0);
  /** The name of a new ingredient. Then the same sheet asks about it, so Back closes both. */
  const [newName, setNewName] = useState<string | null>(null);
  const choose = (line: number) => {
    setAt(line);
    setNewName(null);
    sheet.show();
  };
  const existing = custom.find((r) => r.id === id);
  // Take the lab's draft once; opening the editor later starts blank.
  const start = (): Partial<Recipe> => structuredClone(existing ?? (id === 'new' ? currentDraft() : null) ?? (settings.show === 'zero' ? { ...BLANK, glass: 'highball' as const, ice: 'cubes' as const, lines: BLANK_ZERO } : BLANK));
  const [recipe, setRecipe] = useState<Partial<Recipe>>(() => unfinished.get(id) ?? start());
  const [touched, setTouched] = useState(() => unfinished.has(id));
  useEffect(() => {
    if (touched) unfinished.set(id, recipe);
    else unfinished.delete(id);
  }, [id, recipe, touched]);
  const [problem, setProblem] = useState('');
  // A new drink starts with its name, selected so that typing replaces it.
  const nameBox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (id === 'new') nameBox.current?.select();
  }, [id]);
  const lines = recipe.lines ?? [];
  const change = (patch: Partial<Recipe>) => {
    setRecipe({ ...recipe, ...patch });
    setTouched(true);
  };
  const changeLine = (i: number, patch: Partial<Line>) => change({ lines: lines.map((l, at) => (at === i ? { ...l, ...patch } : l)) });
  const scale = (line: Line): number => (line.unit === 'oz' ? PER_OZ[settings.units] : 1);
  const usable = lines.filter((l) => l.amount > 0);
  const analysis = analyse(usable, recipe.method ?? 'shake');

  /** Puts an ingredient in the line that was tapped, or in a new one at the end. */
  const place = (picked: string) => {
    sheet.close();
    const id = picked as IngredientId;
    if (at < lines.length) changeLine(at, { id, when: undefined });
    else change({ lines: [...lines, { id, ...usual(id, !lines.some((l) => ingredient(l.id).aisle === 'spirits')) }] });
  };

  const save = () => {
    if (!recipe.name?.trim()) return setProblem('Give your drink a name.');
    if (nameTaken(recipe.name, existing?.id)) return setProblem(`There is already a drink called ${recipe.name.trim()}. Give this one another name.`);
    if (usable.length === 0) return setProblem('Add at least one ingredient with an amount.');
    const checked = finishRecipe(recipe, usable, existing?.id);
    if (!checked) return setProblem('Something in this recipe could not be saved. Check the amounts.');
    actions.saveRecipe(checked);
    finishDraft(id, checked.id);
    setTouched(false);
    if (checked.from && !existing) toast(`${checked.name} saved`, { label: 'Make it the main one', run: () => makeMain(checked) });
    else toast('Recipe saved');
    // Replace this address so Back does not return to the form.
    window.location.replace(`#/drink/${checked.id}`);
  };

  return (
    <Page title={existing ? 'Edit recipe' : recipe.from ? 'New version' : 'New recipe'} back actions={touched && <button type="button" className="button quiet" onClick={() => { setRecipe(start()); setTouched(false); setProblem(''); }}>Start over</button>}>
      <form className="columns editor" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <section>
          <label className="field"><span>Name</span><input ref={nameBox} value={recipe.name ?? ''} maxLength={60} onChange={(e) => { change({ name: e.target.value }); setProblem(''); }} autoComplete="off" /></label>
          <label className="field"><span>Description</span><textarea rows={2} maxLength={400} value={recipe.blurb ?? ''} onChange={(e) => change({ blurb: e.target.value })} /></label>

          <h2>Ingredients</h2>
          <ul className="edit-lines">
            {lines.map((line, i) => (
              <li key={i}>
                <button type="button" className="pick-one" aria-haspopup="dialog" aria-label={`Ingredient ${i + 1}: ${ingredient(line.id).name}`} onClick={() => choose(i)}><span>{ingredient(line.id).name}</span><Icon name="next" /></button>
                <AmountInput label={`Amount ${i + 1}`} value={line.amount * scale(line)} onChange={(amount) => changeLine(i, { amount: amount / scale(line) })} />
                <select aria-label={`Measure ${i + 1}`} value={line.unit} onChange={(e) => changeLine(i, { unit: e.target.value as Unit })}><option value="oz">{settings.units}</option>{UNIT_LABELS.map(([u, name]) => <option key={u} value={u}>{name}</option>)}</select>
                <button type="button" className="icon-button" aria-label={`Remove ${ingredient(line.id).name}`} onClick={() => change({ lines: lines.filter((_, at) => at !== i) })}><Icon name="close" /></button>
              </li>
            ))}
          </ul>
          <button type="button" className="button" aria-haspopup="dialog" disabled={lines.length >= 20} onClick={() => choose(lines.length)}><Icon name="plus" />Add ingredient</button>
        </section>

        <section>
          <div className="hero compact" style={tintOf(recipe.colors?.[0] ?? '#d9a45c')}>
            <DrinkArt glass={recipe.glass ?? 'coupe'} ice={recipe.ice} colors={recipe.colors ?? ['#e2a63c']} art={recipe.art} foam={recipe.foam} rim={recipe.rim} />
            <div>
              <RatioBar analysis={analysis} units={settings.units} />
              <p>{analysis.alcoholGrams < 1 ? 'Alcohol-free' : `${standardDrinks(analysis.alcoholGrams, settings.region)}, about ${Math.round(analysis.abv)}%`}</p>
              <BalanceMeter analysis={analysis} />
            </div>
          </div>
          <div className="field-pair">
            <Select<Method> label="Method" value={recipe.method ?? 'shake'} options={METHOD_LABELS} onChange={(method) => change({ method })} />
            <Select<Style> label="Style" value={recipe.style ?? 'sour'} options={STYLE_LABELS} onChange={(style) => change({ style })} />
            <Select<GlassId> label="Glass" value={recipe.glass ?? 'coupe'} options={Object.fromEntries(Object.entries(GLASSES).map(([g, { name }]) => [g, name])) as Record<GlassId, string>} onChange={(glass) => change({ glass })} />
            <Select<Ice> label="Ice" value={recipe.ice ?? 'none'} options={ICE_LABELS} onChange={(ice) => change({ ice })} />
            <label className="field"><span>Garnish</span><input value={recipe.garnish === 'None' ? '' : (recipe.garnish ?? '')} maxLength={80} onChange={(e) => change({ garnish: e.target.value })} /></label>
            <label className="field"><span>Color</span><input type="color" value={recipe.colors?.[0] ?? '#e2a63c'} onChange={(e) => change({ colors: [e.target.value] })} /></label>
          </div>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <button type="submit" className="button primary">Save recipe</button>
        </section>
      </form>
      {sheet.open && (newName === null ? <IngredientPicker current={lines[at]?.id} onPick={place} onNew={setNewName} onClose={sheet.close} /> : <ItemSheet name={newName} use="Use it" onClose={sheet.close} onDone={place} />)}
    </Page>
  );
}
