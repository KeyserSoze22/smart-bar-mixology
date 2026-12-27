// ============================================================================
// COST: one line with the total, and the sheet where prices are typed in
// ============================================================================
import { useState } from 'react';
import { ingredient, inSentence } from '../data/ingredients';
import type { Recipe } from '../data/types';
import { costOf, CURRENCIES, LABEL_ML, money, packOf, pricedIds, readNumber, type Currency, type Price } from '../lib/cost';
import { listWords } from '../lib/steps';
import { actions, useSaved } from '../state/store';
import { Icon, Sheet, useSheet } from './ui';

/** Label sizes are round numbers: 751 ml is really 750. */
const toMl = (oz: number): number => Math.round((oz * LABEL_ML) / 5) * 5;
const ROOM_FOR = 3;

// --- The line under a recipe or a list --------------------------------------
export function CostLine({ entries }: { entries: { recipe: Recipe; servings: number }[] }) {
  const { prices, settings } = useSaved();
  const sheet = useSheet();
  const recipes = entries.map((e) => e.recipe);
  const cost = costOf(entries, prices);
  const show = (amount: number) => money(amount, settings.currency, navigator.language);
  if (!pricedIds(recipes).length) return null;
  const others = (cost?.missing.length ?? 0) - ROOM_FOR;
  return (
    <div className="cost">
      {cost ? (
        <p>
          {cost.missing.length ? 'So far' : 'About'} <b>{show(cost.total / cost.drinks)}</b> a drink{cost.drinks > 1 && <>, <b>{show(cost.total)}</b> for {cost.drinks}</>}
          {cost.missing.length > 0 && <small>Without {others > 0 ? `${cost.missing.slice(0, ROOM_FOR).map(inSentence).join(', ')} and ${others} more` : listWords(cost.missing.map(inSentence))}, which {cost.missing.length === 1 ? 'has' : 'have'} no price yet</small>}
        </p>
      ) : <p>What does it cost?</p>}
      <button type="button" className="text-button" onClick={sheet.show}><Icon name="tag" />{cost ? 'Prices' : 'Add prices'}</button>
      {sheet.open && <PriceSheet ids={pricedIds(recipes)} onClose={sheet.close} />}
    </div>
  );
}

// --- Typing prices ----------------------------------------------------------
/** Keeps exactly what was typed, and passes on only numbers that make sense. */
function NumberBox({ label, start, placeholder, onNumber }: { label: string; start: string; placeholder?: string; onNumber: (value: number | null) => void }) {
  const [typed, setTyped] = useState(start);
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      enterKeyHint="next"
      maxLength={9}
      aria-label={label}
      placeholder={placeholder}
      value={typed}
      onChange={(e) => {
        const text = e.target.value.replace(/[^\d.,]/g, '');
        setTyped(text);
        onNumber(readNumber(text));
      }}
    />
  );
}

function PriceRow({ id }: { id: string }) {
  const { prices, settings } = useSaved();
  const { name, aisle } = ingredient(id);
  const pack = packOf(id)!;
  const price: Price | undefined = prices[id];
  // Bottles are labeled in milliliters everywhere, the United States included.
  const ounces = settings.units === 'oz' && !['spirits', 'liqueurs', 'wine'].includes(aisle);
  const [size, setSize] = useState(price?.oz ?? pack.oz);
  const [paid, setPaid] = useState<number | null>(price?.paid ?? null);
  const save = (nextPaid: number | null, nextSize: number) => actions.setPrice(id, nextPaid ? { paid: nextPaid, ...(Math.abs(nextSize - pack.oz) > 0.05 ? { oz: nextSize } : {}) } : null);
  return (
    <li>
      <span>{name}<small>{pack.word === 'each' ? 'Each' : `One ${pack.word}`}</small></span>
      <NumberBox label={`${name} price`} placeholder="0.00" start={price ? String(price.paid) : ''} onNumber={(value) => { setPaid(value); save(value, size); }} />
      {pack.sized && (
        <label className="size">
          <NumberBox label={`${name} ${pack.word} size in ${ounces ? 'ounces' : 'milliliters'}`} start={String(ounces ? Number(size.toFixed(1)) : toMl(size))} onNumber={(value) => { if (!value) return; const oz = ounces ? value : value / LABEL_ML; setSize(oz); save(paid, oz); }} />
          <span aria-hidden="true">{ounces ? 'oz' : 'ml'}</span>
        </label>
      )}
    </li>
  );
}

export function PriceSheet({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { settings } = useSaved();
  return (
    <Sheet title="Prices" onClose={onClose} footer={<button type="button" className="button primary" onClick={onClose}>Done</button>}>
      <p>Type what you paid. Skip anything you do not know. Prices stay on this device.</p>
      <label className="setting"><span>Currency</span>
        <select value={settings.currency} onChange={(e) => actions.set({ currency: e.target.value as Currency })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
      </label>
      <ul className="prices">{ids.map((id) => <PriceRow key={id} id={id} />)}</ul>
    </Sheet>
  );
}
