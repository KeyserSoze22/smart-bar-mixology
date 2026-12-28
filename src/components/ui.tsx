// ============================================================================
// SHARED INTERFACE PIECES
// Small building blocks used by several screens.
// ============================================================================
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ROLE_LABELS, TASTE_LABELS } from '../data/labels';
import { since } from '../data/originals';
import type { Recipe } from '../data/types';
import { glow } from '../lib/color';
import { APP_NAME } from '../lib/edition';
import { buzz, chime, prepareSound, tap } from '../lib/device';
import { analyseRecipe, balance, drinkCount, REGIONS, STRENGTH_LABELS, strengthBand, type Analysis } from '../lib/strength';
import { formatVolume, type UnitSystem } from '../lib/units';
import { goBack } from '../state/router';
import { actions, useReady, useSaved } from '../state/store';
import { Counter } from './Counter';
import { DrinkArt } from './DrinkArt';

// --- Icons ------------------------------------------------------------------
/** Line icons on a 24 px grid. Each is one path, drawn in the text colour. */
const ICONS = {
  home: 'M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5.5h4V20',
  grid: 'M5 5h5.5v5.5H5zM13.5 5H19v5.5h-5.5zM5 13.5h5.5V19H5zM13.5 13.5H19V19h-5.5z',
  bar: 'M9 3h3v4l1.5 2.5V20H7.5V9.5L9 7V3ZM7.5 13h6M16.5 12h3.5l-.6 8h-2.3l-.6-8Z',
  lab: 'M9.5 3h5M10.5 3v6L5 18.5A1.7 1.7 0 0 0 6.5 21h11a1.7 1.7 0 0 0 1.5-2.5L13.5 9V3M8 14.5h8',
  list: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 1.5-2M4 12l1 1 1.5-2M4 18l1 1 1.5-2',
  learn: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5M12 6.5C14 5 17 4.5 20 5v13c-3-.5-6 0-8 1.5M12 6.5v13',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20 20',
  back: 'M14.5 5 8 12l6.5 7',
  next: 'M9.5 5 16 12l-6.5 7',
  spark: 'M12 3c.7 5.4 3.6 8.3 9 9-5.4.7-8.3 3.6-9 9-.7-5.4-3.6-8.3-9-9 5.4-.7 8.3-3.6 9-9Z',
  star: 'm12 4 2.4 5 5.6.7-4.1 3.8 1 5.5-4.9-2.7L7.1 19l1-5.5L4 9.7 9.6 9 12 4Z',
  share: 'M12 15V4M8 7.5 12 4l4 3.5M6 12v7h12v-7',
  filter: 'M4 6h16M7 12h10M10 18h4',
  plus: 'M12 5v14M5 12h14',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  minus: 'M5 12h14',
  close: 'm6 6 12 12M18 6 6 18',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  shake: 'M8.5 9h7l-1 11.5h-5L8.5 9ZM9 9l1-4h4l1 4M11 5V3h2v2M4.5 11v5M19.5 11v5',
  stir: 'M6 8h12l-1.2 12.5H7.2L6 8ZM6.6 13h10.8M14.5 13l3-10.5',
  timer: 'M12 20.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM12 9v4l2.5 1.5M9.5 3h5',
  edit: 'M5 19h3.5L19 8.5 15.5 5 5 15.5V19Z',
  trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7',
  print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7v-6Z',
  dice: 'M5 5h14v14H5zM9 9h.01M15 15h.01M12 12h.01M15 9h.01M9 15h.01',
  history: 'M12 8v4.5l3 1.5M4.5 12a7.5 7.5 0 1 0 2.2-5.3M6.7 3v3.7h3.7',
  copy: 'M9 9h10v11H9zM15 9V4H5v11h4',
  tag: 'M4 4h8l8.5 8.5-8 8L4 12V4ZM8.5 8.5h.01',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5M20 14v2M14 20h2.5M20 19.5v.5',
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
export function Page({ title, home, back, actions: buttons, children, className }: { title: string; home?: boolean; back?: boolean; actions?: ReactNode; children: ReactNode; className?: string }) {
  useEffect(() => {
    document.title = home ? APP_NAME : `${title} | ${APP_NAME}`;
  }, [title, home]);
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
export function Stats({ analysis, waiting }: { analysis: Analysis; waiting?: boolean | undefined }) {
  const { units, region, calories } = useSaved().settings;
  const alcoholic = analysis.alcoholGrams >= 1;
  return (
    <>
    <dl className="stats">
      <div><dt>{alcoholic ? REGIONS[region].title : 'Alcohol'}</dt><dd>{alcoholic ? drinkCount(analysis.alcoholGrams, region) : 'None'}</dd></div>
      {alcoholic && <div><dt>Strength</dt><dd>about {Math.round(analysis.abv)}%</dd></div>}
      <div><dt>In the glass</dt><dd>about {formatVolume(Math.round(analysis.finalOz * 2) / 2, units)}</dd></div>
    </dl>
    {calories && <Counter kcal={analysis.kcal} waiting={waiting} />}
    </>
  );
}

// --- Brief messages ---------------------------------------------------------
interface Message {
  text: string;
  action?: { label: string; run: () => void };
}
let message: Message = { text: '' };
let shown = false;
let snapshot = { ...message, shown };
let clearMessage: ReturnType<typeof setTimeout> | undefined;
const watchers = new Set<() => void>();
const publish = () => {
  snapshot = { ...message, shown };
  for (const watcher of watchers) watcher();
};
const hideToast = () => {
  shown = false; // the words stay while it fades out
  publish();
};
/** Shows a short confirmation at the bottom of the screen, with an optional button such as Undo. */
export function toast(text: string, action?: Message['action']): void {
  clearTimeout(clearMessage);
  message = { text, action };
  shown = true;
  publish();
  clearMessage = setTimeout(hideToast, action ? 6000 : 2600);
}
export function Toast() {
  const { text, action, shown: show } = useSyncExternalStore((w) => (watchers.add(w), () => watchers.delete(w)), () => snapshot);
  return (
    <div className="toast" role="status" aria-live="polite" data-show={show}>
      <span>{text}</span>
      {show && action && <button type="button" onClick={() => { hideToast(); action.run(); }}>{action.label}</button>}
    </div>
  );
}

// --- Sheet ------------------------------------------------------------------
/**
 * A panel that slides up on phones and sits in the middle on wide screens.
 * Opening it adds a browser history entry, so the phone's back button or gesture
 * closes the sheet instead of leaving the screen.
 */
export function useSheet(): { open: boolean; show: () => void; close: () => void } {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const closed = () => setOpen(false);
    window.addEventListener('popstate', closed);
    return () => window.removeEventListener('popstate', closed);
  }, [open]);
  return {
    open,
    show: () => {
      window.history.pushState({ sheet: true }, '');
      setOpen(true);
    },
    close: () => window.history.back(),
  };
}

/** Lets a finger pull a sheet down by its top edge, to close it. */
function usePull(onClose: () => void) {
  const from = useRef<{ y: number; time: number } | null>(null);
  const sheet = (e: ReactPointerEvent): HTMLElement => e.currentTarget.closest('dialog')!;
  const down = (e: ReactPointerEvent) => {
    if (e.pointerType === 'mouse' || !e.isPrimary || (e.target as Element).closest('button')) return;
    from.current = { y: e.clientY, time: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: ReactPointerEvent) => {
    if (from.current) sheet(e).style.translate = `0 ${Math.max(0, e.clientY - from.current.y)}px`;
  };
  const up = (e: ReactPointerEvent) => {
    if (!from.current) return;
    const far = e.clientY - from.current.y;
    const fast = far / Math.max(8, e.timeStamp - from.current.time);
    from.current = null;
    if (e.type === 'pointerup' && (far > 110 || (far > 30 && fast > 0.5))) onClose();
    else sheet(e).style.translate = '';
  };
  return { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };
}

export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const pull = usePull(onClose);
  return (
    // The browser keeps focus inside and closes on Escape; tapping outside closes too.
    <dialog ref={dialog} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === dialog.current) onClose(); }}>
      <div className="sheet-body">
        <header className="page-head" {...pull}><h2>{title}</h2><IconButton icon="close" label="Close" onClick={onClose} /></header>
        <div className="sheet-content">{children}</div>
        <footer className="sheet-footer">{footer}</footer>
      </div>
    </dialog>
  );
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
      <output aria-live="polite"><span key={value}>{format ? format(value) : value}</span></output>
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
/** Grows into a dial with a moon circling it while it runs. Counts down from the step's time, then vibrates, plays a tone and reports back. */
export function StepTimer({ seconds, motion, onDone }: { seconds: number; motion: 'shake' | 'stir' | 'wait'; onDone: () => void }) {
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
      chime();
      done.current();
    }, 200);
    return () => clearInterval(id);
  }, [running, seconds]);
  const show = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} s`);
  return (
    <button type="button" className="timer" aria-pressed={running} aria-label={running ? `Stop timer, ${show(left)} left` : `Start ${show(seconds)} timer`} data-motion={running ? motion : undefined} style={{ '--time': `${seconds}s` } as React.CSSProperties} onClick={() => { prepareSound(); setLeft(running ? null : seconds); }}>
      {running && (
        <svg className="dial" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <circle className="dial-planet" cx="50" cy="50" r="33" />
          <circle className="dial-track" cx="50" cy="50" r="44" />
          <circle className="dial-left" cx="50" cy="50" r="44" pathLength="100" transform="rotate(-90 50 50)" />
          <circle className="dial-moon" cx="50" cy="6" r="4.5" />
        </svg>
      )}
      <Icon name={running ? (motion === 'wait' ? 'timer' : motion) : 'timer'} />
      <span>{show(left ?? seconds)}</span>
    </button>
  );
}

// --- Drink card -------------------------------------------------------------
/** Hands a panel its drink's color, and the brighter version used as light. */
export const tintOf = (color: string) => ({ '--drink': color, '--glow': glow(color) }) as React.CSSProperties;
export const tint = (recipe: Recipe) => tintOf(recipe.colors[Math.floor(recipe.colors.length / 2)]!);

/** How strong it is. Where every drink is alcohol-free, the taste says more. */
export const inShort = (recipe: Recipe, zero: boolean): string =>
  (zero && recipe.taste.slice(0, 2).map((t, i) => (i ? TASTE_LABELS[t].toLowerCase() : TASTE_LABELS[t])).join(', ')) || STRENGTH_LABELS[strengthBand(analyseRecipe(recipe).alcoholGrams)];

export function DrinkCard({ recipe, note, ready }: { recipe: Recipe; note?: string; ready?: boolean }) {
  const { favourites, settings, custom } = useSaved();
  const stacked = recipe.from || custom.some((r) => r.from === recipe.id);
  const analysis = analyseRecipe(recipe);
  const favourite = favourites.includes(recipe.id);
  return (
    <article className={stacked ? 'card stacked' : 'card'} style={tint(recipe)} data-since={since(recipe.id)}>
      <a href={`#/drink/${recipe.id}`}>
        {ready && <span className="card-ready" title="You have everything for this"><Icon name="check" /><span className="hidden">Ready to make: </span></span>}
        <DrinkArt {...recipe} />
        <h3>{recipe.name}</h3>
        <p>{note ?? inShort(recipe, settings.show === 'zero')}</p>
        <RatioBar analysis={analysis} units={settings.units} />
      </a>
      <button type="button" className="card-star" aria-pressed={favourite} aria-label={`Favorite ${recipe.name}`} onClick={() => { tap(); actions.toggleFavourite(recipe.id); }}>
        <Icon name="star" filled={favourite} />
      </button>
    </article>
  );
}

/** `mark` shows which drinks the shelf can make; My Bar already says so. */
export function DrinkGrid({ recipes, note, mark }: { recipes: Recipe[]; note?: (recipe: Recipe) => string | undefined; mark?: boolean }) {
  const ready = useReady();
  return <div className="grid">{recipes.map((r) => <DrinkCard key={r.id} recipe={r} note={note?.(r)} ready={mark && ready.has(r.id)} />)}</div>;
}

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
