// ============================================================================
// SHARED INTERFACE PIECES
// Small building blocks used by several screens.
// ============================================================================
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ROLE_LABELS } from '../data/labels';
import type { Recipe } from '../data/types';
import { buzz, tap } from '../lib/device';
import { analyseRecipe, balance, drinkCount, REGIONS, STRENGTH_LABELS, strengthBand, type Analysis } from '../lib/strength';
import { formatVolume, type UnitSystem } from '../lib/units';
import { goBack } from '../state/router';
import { actions, useSaved } from '../state/store';
import { DrinkArt } from './DrinkArt';

// --- Icons ------------------------------------------------------------------
/** Line icons on a 24 px grid. Each is one path, drawn in the text colour. */
const ICONS = {
  drinks: 'M5 4h14l-7 8.5L5 4ZM12 12.5V20M8 20h8M15.5 8h-7',
  bar: 'M9 3h3v4l1.5 2.5V20H7.5V9.5L9 7V3ZM7.5 13h6M16.5 12h3.5l-.6 8h-2.3l-.6-8Z',
  lab: 'M9.5 3h5M10.5 3v6L5 18.5A1.7 1.7 0 0 0 6.5 21h11a1.7 1.7 0 0 0 1.5-2.5L13.5 9V3M8 14.5h8',
  list: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 1.5-2M4 12l1 1 1.5-2M4 18l1 1 1.5-2',
  learn: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5M12 6.5C14 5 17 4.5 20 5v13c-3-.5-6 0-8 1.5M12 6.5v13',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20 20',
  back: 'M14.5 5 8 12l6.5 7',
  next: 'M9.5 5 16 12l-6.5 7',
  star: 'm12 4 2.4 5 5.6.7-4.1 3.8 1 5.5-4.9-2.7L7.1 19l1-5.5L4 9.7 9.6 9 12 4Z',
  share: 'M12 15V4M8 7.5 12 4l4 3.5M6 12v7h12v-7',
  filter: 'M4 6h16M7 12h10M10 18h4',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'm6 6 12 12M18 6 6 18',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  timer: 'M12 20.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM12 9v4l2.5 1.5M9.5 3h5',
  edit: 'M5 19h3.5L19 8.5 15.5 5 5 15.5V19Z',
  trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7',
  print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7v-6Z',
  dice: 'M5 5h14v14H5zM9 9h.01M15 15h.01M12 12h.01M15 9h.01M9 15h.01',
  copy: 'M9 9h10v11H9zM15 9V4H5v11h4',
} as const;
export type IconName = keyof typeof ICONS;

export const Icon = ({ name, filled }: { name: IconName; filled?: boolean }) => (
  <svg viewBox="0 0 24 24" className="icon" aria-hidden="true" focusable="false" fill={filled ? 'currentColor' : 'none'}>
    <path d={ICONS[name]} />
  </svg>
);

/** A button that shows only an icon. The label is read by screen readers. */
export const IconButton = ({ icon, label, onClick, pressed, filled }: { icon: IconName; label: string; onClick: () => void; pressed?: boolean; filled?: boolean }) => (
  <button type="button" className="icon-button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}>
    <Icon name={icon} filled={filled} />
  </button>
);

// --- Page frame -------------------------------------------------------------
export function Page({ title, back, actions: buttons, children, className }: { title: string; back?: boolean; actions?: ReactNode; children: ReactNode; className?: string }) {
  useEffect(() => {
    document.title = `${title} | Smart Bar Mixology`;
  }, [title]);
  return (
    <main id="main" className={`page ${className ?? ''}`} tabIndex={-1}>
      <header className="page-head">
        {back && <IconButton icon="back" label="Back" onClick={goBack} />}
        <h1>{title}</h1>
        {buttons && <div className="page-actions">{buttons}</div>}
      </header>
      {children}
    </main>
  );
}

/** Alcohol, strength and size, in the person's own units. */
export function Stats({ analysis }: { analysis: Analysis }) {
  const { units, region } = useSaved().settings;
  const alcoholic = analysis.alcoholGrams >= 1;
  return (
    <dl className="stats">
      <div><dt>{REGIONS[region].title}</dt><dd>{alcoholic ? drinkCount(analysis.alcoholGrams, region) : 'None'}</dd></div>
      {alcoholic && <div><dt>Strength</dt><dd>about {Math.round(analysis.abv)}%</dd></div>}
      <div><dt>In the glass</dt><dd>about {formatVolume(Math.round(analysis.finalOz * 2) / 2, units)}</dd></div>
    </dl>
  );
}

// --- Brief messages ---------------------------------------------------------
let message = '';
let clearMessage: ReturnType<typeof setTimeout> | undefined;
const watchers = new Set<() => void>();
const setMessage = (text: string) => {
  message = text;
  for (const watcher of watchers) watcher();
};
/** Shows a short confirmation at the bottom of the screen. */
export function toast(text: string): void {
  clearTimeout(clearMessage);
  setMessage(text);
  clearMessage = setTimeout(() => setMessage(''), 2600);
}
export function Toast() {
  const text = useSyncExternalStore((w) => (watchers.add(w), () => watchers.delete(w)), () => message);
  return <div className="toast" role="status" aria-live="polite" data-show={Boolean(text)}>{text}</div>;
}

// --- Number stepper ---------------------------------------------------------
export function Stepper({ value, min, max, step = 1, label, format, onChange }: { value: number; min: number; max: number; step?: number; label: string; format?: (value: number) => string; onChange: (value: number) => void }) {
  const move = (by: number) => {
    tap();
    onChange(Math.min(max, Math.max(min, value + by)));
  };
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Less: ${label}`} disabled={value <= min} onClick={() => move(-step)}><Icon name="minus" /></button>
      <output aria-live="polite">{format ? format(value) : value}</output>
      <button type="button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => move(step)}><Icon name="plus" /></button>
    </div>
  );
}

// --- Choice buttons ---------------------------------------------------------
/** A row of options where one is chosen. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>{name}</button>
      ))}
    </div>
  );
}

export const Switch = ({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }) => (
  <label className="switch">
    <span>{label}{hint && <small>{hint}</small>}</span>
    <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
  </label>
);

// --- Ratio bar --------------------------------------------------------------
/** The drink as proportions: one coloured block for each job in the glass. */
export function RatioBar({ analysis, units, legend }: { analysis: Analysis; units: UnitSystem; legend?: boolean }) {
  const { byRole } = analysis;
  const summary = byRole.map(({ role, oz }) => `${ROLE_LABELS[role]} ${formatVolume(oz, units)}`).join(', ');
  return (
    <div className="ratio">
      <div className="ratio-bar" role={legend ? undefined : 'img'} aria-label={legend ? undefined : summary} aria-hidden={legend || undefined}>
        {byRole.map(({ role, oz }) => <span key={role} data-role={role} style={{ flexGrow: oz }} />)}
      </div>
      {legend && (
        <ul className="ratio-legend">
          {byRole.map(({ role, oz }) => (
            <li key={role}><i data-role={role} />{ROLE_LABELS[role]} <b>{formatVolume(oz, units)}</b></li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Tart to sweet, shown only for drinks built around citrus. */
export function BalanceMeter({ analysis }: { analysis: Analysis }) {
  const score = balance(analysis);
  if (!score) return null;
  return (
    <div className="balance">
      <div className="balance-head"><span>Balance</span><b>{score.verdict}</b></div>
      <div className="balance-track" aria-hidden="true"><i style={{ left: `${score.position * 100}%` }} /></div>
      <div className="balance-ends" aria-hidden="true"><span>Tart</span><span>Sweet</span></div>
    </div>
  );
}

// --- Step timer -------------------------------------------------------------
/** Counts down from the step's time, then vibrates and reports back. */
export function StepTimer({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const [left, setLeft] = useState<number | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  const running = left !== null;
  useEffect(() => {
    if (!running) return;
    // Measure against the clock, because timers slow down in the background.
    const end = Date.now() + seconds * 1000;
    const id = setInterval(() => {
      const remaining = Math.ceil((end - Date.now()) / 1000);
      if (remaining > 0) return setLeft(remaining);
      clearInterval(id); // finish exactly once, even if the page was frozen
      setLeft(null);
      buzz();
      done.current();
    }, 200);
    return () => clearInterval(id);
  }, [running, seconds]);
  const show = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} s`);
  return (
    <button type="button" className="timer" aria-pressed={running} aria-label={running ? `Stop timer, ${show(left)} left` : `Start ${show(seconds)} timer`} onClick={() => setLeft(running ? null : seconds)}>
      <Icon name={running ? 'close' : 'timer'} />
      <span>{show(left ?? seconds)}</span>
    </button>
  );
}

// --- Drink card -------------------------------------------------------------
/** Sets the card's tint from the drink's own colour. */
export const tint = (recipe: Recipe) => ({ '--drink': recipe.colors[Math.floor(recipe.colors.length / 2)] }) as React.CSSProperties;

export function DrinkCard({ recipe, note }: { recipe: Recipe; note?: string }) {
  const { favourites, settings } = useSaved();
  const analysis = analyseRecipe(recipe);
  const favourite = favourites.includes(recipe.id);
  return (
    <article className="card" style={tint(recipe)}>
      <a href={`#/drink/${recipe.id}`}>
        <DrinkArt {...recipe} />
        <h3>{recipe.name}</h3>
        <p>{note ?? STRENGTH_LABELS[strengthBand(analysis.alcoholGrams)]}</p>
        <RatioBar analysis={analysis} units={settings.units} />
      </a>
      <button type="button" className="card-star" aria-pressed={favourite} aria-label={`Favorite ${recipe.name}`} onClick={() => { tap(); actions.toggleFavourite(recipe.id); }}>
        <Icon name="star" filled={favourite} />
      </button>
    </article>
  );
}

export const DrinkGrid = ({ recipes, note }: { recipes: Recipe[]; note?: (recipe: Recipe) => string | undefined }) => (
  <div className="grid">{recipes.map((r) => <DrinkCard key={r.id} recipe={r} note={note?.(r)} />)}</div>
);

// --- Two-tap confirmation ---------------------------------------------------
/** For destructive actions: the first tap asks, the second one does it. */
export function ConfirmButton({ label, confirm, onConfirm, icon }: { label: string; confirm: string; onConfirm: () => void; icon?: IconName }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const id = setTimeout(() => setAsking(false), 4000);
    return () => clearTimeout(id);
  }, [asking]);
  return (
    <button type="button" className={asking ? 'button danger' : 'button quiet'} onClick={() => { if (asking) onConfirm(); setAsking(!asking); }}>
      {icon && <Icon name={icon} />}{asking ? confirm : label}
    </button>
  );
}

export const Empty = ({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) => (
  <div className="empty"><h2>{title}</h2><p>{children}</p>{action}</div>
);
