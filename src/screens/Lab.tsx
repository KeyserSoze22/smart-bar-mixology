// ============================================================================
// RATIO LAB: start from a proven formula, swap parts, and see what happens
// ============================================================================
import { useState } from 'react';
import { DrinkArt } from '../components/DrinkArt';
import { BalanceMeter, Icon, Page, RatioBar, Stats, Stepper } from '../components/ui';
import { ingredient } from '../data/ingredients';
import type { IngredientId, Recipe, Role } from '../data/types';
import { FORMULAS, labLines, type Formula } from '../lib/lab';
import { analyse, balance, type Analysis } from '../lib/strength';
import { formatVolume, fraction } from '../lib/units';
import { go } from '../state/router';
import { useSettings } from '../state/store';
import { startDraft } from './Editor';

/** Typical colour of each ingredient, for the preview glass. */
const COLOURS: Partial<Record<IngredientId, string>> = {
  bourbon: '#c9772c', rye: '#bf6a26', 'irish-whiskey': '#d39a48', 'blended-scotch': '#cf8f3e', cognac: '#bd6a28', 'gold-rum': '#c98436', 'dark-rum': '#74381a', reposado: '#dcb563', 'apple-brandy': '#cf8b3c',
  'red-aperitivo': '#c4252a', 'orange-aperitivo': '#ee6a22', 'gentian-aperitif': '#e6cf52', amaro: '#8f4420', 'dark-amaro': '#4a2010', 'sweet-vermouth': '#8e3322', grenadine: '#cf2740', 'raspberry-syrup': '#d63a5c', cassis: '#6d1540', 'cherry-liqueur': '#8e1a2c',
  cola: '#5c2d15', 'grapefruit-soda': '#f3b29a', 'green-herbal': '#b9cf5a', 'yellow-herbal': '#e6cf5a', 'honey-syrup': '#e8b84a', 'demerara-syrup': '#b5702c', amaretto: '#c07832',
};
const ROLE_COLOURS: Record<Role, string> = { base: '#f0efe0', modifier: '#f0d9a0', sour: '#eef0c0', sweet: '#f4ead0', bitter: '#c4252a', length: '#f1f5ec', cream: '#f7efe0', accent: '#d9a45c' };

/** Blends the parts by volume, giving strong colours more pull than clear ones. */
function blend(lines: { id: IngredientId; amount: number }[]): string {
  let total = 0;
  const sum = [0, 0, 0];
  for (const { id, amount } of lines) {
    const hex = COLOURS[id] ?? ROLE_COLOURS[ingredient(id).role];
    const weight = amount * (COLOURS[id] ? 2.2 : 1);
    total += weight;
    [1, 3, 5].forEach((at, i) => (sum[i]! += parseInt(hex.slice(at, at + 2), 16) * weight));
  }
  return `#${sum.map((v) => Math.round(v / (total || 1)).toString(16).padStart(2, '0')).join('')}`;
}

/** One plain suggestion, based on the numbers. */
function advice(formula: Formula, a: Analysis): string {
  const score = balance(a);
  if (a.alcoholGrams > 14 * 2.3) return 'That is more than two standard drinks in one glass. Consider a smaller pour of spirit.';
  if (score?.verdict === 'Dry and tart') return formula.id === 'daisy' ? 'Dry, as this family should be. Add a barspoon of syrup if it is too sharp.' : 'On the tart side. Add ¼ oz of the sweet part, or take back a little citrus.';
  if (score?.verdict === 'On the sweet side') return 'On the sweet side. Add ¼ oz of citrus, or cut the sweet part.';
  if (score) return 'In the range where most sours land. Mix one, taste, then adjust by ¼ oz.';
  if (formula.method === 'stir' && a.abv > 32) return 'Very strong. Stir a little longer for more water.';
  return 'Taste before you serve. A couple of dashes of bitters can pull the parts together.';
}

export function Lab() {
  const { units } = useSettings();
  const [formula, setFormula] = useState(FORMULAS[0]!);
  const [picks, setPicks] = useState<string[]>([]);
  const [amounts, setAmounts] = useState<number[]>([]);

  const choose = (next: Formula) => {
    setFormula(next);
    setPicks([]);
    setAmounts([]);
  };
  const set = <T,>(list: T[], i: number, value: T): T[] => {
    const next = [...list];
    next[i] = value;
    return next;
  };

  const lines = labLines(formula, picks, amounts);
  const analysis = analyse(lines, formula.method);
  const colour = blend(lines);
  const changed = formula.slots.some((slot, i) => (amounts[i] ?? slot.amount) !== slot.amount);

  const save = () => {
    const recipe: Partial<Recipe> = { name: '', method: formula.method, style: formula.style, glass: formula.glass, ice: formula.ice, lines, colors: [colour], blurb: '' };
    startDraft(recipe);
    go('/edit/new');
  };

  return (
    <Page title="Ratio lab">
      <p className="lead">Most cocktails follow one of a few ratios. Pick one, swap the parts and make it yours.</p>
      <div className="scroller" role="group" aria-label="Formula">
        {FORMULAS.map((f) => <button key={f.id} type="button" className="chip" aria-pressed={f.id === formula.id} onClick={() => choose(f)}>{f.name}</button>)}
      </div>

      <section className="hero" style={{ '--drink': colour } as React.CSSProperties}>
        <DrinkArt key={formula.id} glass={formula.glass} ice={formula.ice} colors={[colour]} crop />
        <div>
          <p className="big-ratio">{formula.ratio}</p>
          {changed && <p className="yours">Yours: {lines.map((l) => (units === 'oz' ? fraction(l.amount) : formatVolume(l.amount, units))).join(' : ')} <button type="button" className="text-button" onClick={() => choose(formula)}>Reset</button></p>}
          <p>{formula.about}</p>
          <p className="small">{formula.examples}</p>
        </div>
        <Stats analysis={analysis} />
      </section>

      <div className="columns">
        <section aria-label="Parts" className="slots">
          {formula.slots.map((slot, i) => {
            const id = picks[i] ?? slot.options[0]!;
            const amount = amounts[i] ?? slot.amount;
            return (
              <div className="slot" key={`${formula.id}-${slot.label}`}>
                <label>
                  <span><i data-role={ingredient(id).role} />{slot.label}</span>
                  <select value={id} onChange={(e) => setPicks(set(picks, i, e.target.value))}>
                    {slot.options.map((option) => <option key={option} value={option}>{ingredient(option).name}</option>)}
                  </select>
                </label>
                <Stepper value={amount} min={0.25} max={slot.when === 'top' ? 8 : 3} step={0.25} label={`${slot.label} amount`} format={(v) => formatVolume(v, units)} onChange={(v) => setAmounts(set(amounts, i, v))} />
              </div>
            );
          })}
        </section>
        <section aria-label="Result">
          <RatioBar analysis={analysis} units={units} legend />
          <BalanceMeter analysis={analysis} />
          <p className="advice" aria-live="polite">{advice(formula, analysis)}</p>
          <button type="button" className="button primary" onClick={save}><Icon name="plus" />Save as my recipe</button>
        </section>
      </div>
    </Page>
  );
}
