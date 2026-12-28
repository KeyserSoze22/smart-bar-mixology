// ============================================================================
// A DECK OF CARDS
// Swipe a drink away to see the one underneath. Left is the next drink, right is the one
// before. Arrow keys do the same on a computer, and the dice and the Back button do it
// for people who cannot or do not want to swipe.
//
// Workflow: when a sideways drag starts, the screen becomes a card that follows the
// finger, and the other drink is drawn under it. Let go far or fast enough and the card
// flies off, and only then does the address change. Otherwise it springs back.
// ============================================================================
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Recipe } from '../data/types';
import { tap } from '../lib/device';
import { endScreenChange, prefersLessMotion, whenDone } from '../lib/motion';
import { RecipeHero } from './RecipeHero';
import { Icon } from './ui';

export type Side = 'next' | 'back';
export interface Card {
  /** Left out for another kind of screen: then only the sky shows below. */
  recipe?: Recipe;
  /** Changes the address to this drink. */
  open: () => void;
}

/** Things that use a sideways drag themselves. */
const OWN_DRAG = '.scroller, input, textarea, select, dialog';
/** Pixels before a drag counts as one, and before a quick flick counts. */
const START = 10;
const FLICK = 36;
/** A flick is judged by its last moment (ms), at this speed (pixels per ms). A gentle swipe is about 0.3. */
const RECENT = 90;
const FAST = 0.2;

const root = document.documentElement;
const lean = (x: number): string => {
  const part = prefersLessMotion() ? 0 : x / window.innerWidth;
  return `perspective(1400px) translateX(${x}px) rotateY(${part * -16}deg) rotate(${part * 7}deg)`;
};
/** The drink floats above its card, so it lags behind when the card moves. */
const lag = (main: HTMLElement, x: number): void => {
  const art = main.querySelector<SVGElement>('.hero .art');
  if (art) art.style.translate = x && !prefersLessMotion() ? `${x * -0.08}px` : '';
};

/** Turns the screen into a card the size of the window, wherever it is scrolled to. */
function lift(main: HTMLElement): void {
  main.style.setProperty('--seen', `${window.scrollY - main.offsetTop}px`);
  main.classList.add('lifted');
}
function putDown(main: HTMLElement): void {
  lag(main, 0);
  main.classList.remove('lifted');
  main.style.transform = '';
}

interface Drag {
  pointer: number;
  x: number;
  y: number;
  /** Where the finger was during the last moment. */
  trail: { x: number; time: number }[];
  moved: number;
  side: Side | null;
  card: Card | undefined;
}

/**
 * `look` says which drink lies on a side. `version` is anything that changes the answer:
 * until it does, dragging back and forth keeps showing the same drink.
 */
export function useDeck(on: boolean, version: string, look: (side: Side) => Card | undefined): { under: ReactNode; deal: (side: Side, card?: Card) => void } {
  const [under, setUnder] = useState<Card | null>(null);
  const drag = useRef<Drag | null>(null);
  const leaving = useRef(false);
  const seen = useRef<{ version: string; cards: Partial<Record<Side, Card | undefined>> }>({ version, cards: {} });

  const cardOn = (side: Side): Card | undefined => {
    if (seen.current.version !== version) seen.current = { version, cards: {} };
    if (!(side in seen.current.cards)) seen.current.cards[side] = look(side);
    return seen.current.cards[side];
  };
  /** 0 is far below, 1 is lying where the top card was. */
  const raise = (near: number, smoothly = false) => {
    const card = document.querySelector<HTMLElement>('.under-card');
    card?.classList.toggle('smooth', smoothly);
    card?.style.setProperty('--near', String(Math.min(1, near)));
  };

  const nearness = (d: Drag): number => Math.abs(d.moved) / (window.innerWidth * 0.6);
  // The other drink is drawn a moment after the finger moved; it must not wait for the next move.
  useLayoutEffect(() => {
    if (under && drag.current?.side) raise(nearness(drag.current));
  }, [under]);

  const flyOff = (main: HTMLElement, from: number, side: Side, card: Card) => {
    leaving.current = true;
    tap();
    const land = () => {
      root.dataset.deck = 'true'; // tells the screen change that the animation is done
      card.open();
      // The address always changes. Should a browser refuse, the card must come back.
      setTimeout(() => {
        if (!main.isConnected) return;
        delete root.dataset.deck;
        leaving.current = false;
        main.getAnimations().forEach((a) => a.cancel());
        putDown(main);
        setUnder(null);
      }, 800);
    };
    if (prefersLessMotion()) return land();
    raise(1, true);
    const away = (side === 'next' ? -1.3 : 1.3) * window.innerWidth;
    whenDone(main.animate([{ transform: lean(from) }, { transform: lean(away) }], { duration: 250, easing: 'cubic-bezier(0.35, 0, 0.75, 0.6)', fill: 'forwards' }).finished, 450, land);
  };

  /** Plays the same swap without a finger: for the dice and the arrow keys. */
  const deal = (side: Side, card: Card | undefined = cardOn(side)) => {
    const main = document.getElementById('main');
    if (!main || !card || leaving.current) return;
    if (prefersLessMotion()) return flyOff(main, 0, side, card);
    leaving.current = true;
    lift(main);
    setUnder(card);
    const drawn = new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    whenDone(drawn, 200, () => flyOff(main, 0, side, card)); // once the lower card is there
  };

  // Before the drink is painted: with a plain effect, a swipe or key right after it appears is lost.
  useLayoutEffect(() => {
    const main = document.getElementById('main');
    if (!on || !main) return;

    const down = (e: PointerEvent) => {
      const target = e.target as Element;
      if (!e.isPrimary || e.pointerType === 'mouse' || leaving.current || target.closest(OWN_DRAG)) return;
      // While a screen change is animated, the browser hands every touch to the whole page.
      if (target === root) endScreenChange();
      else if (!main.contains(target)) return;
      // The trail starts where the finger lands: a busy phone may report a fast flick as a single move.
      drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, trail: [{ x: e.clientX, time: e.timeStamp }], moved: 0, side: null, card: undefined };
    };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointer) return;
      const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
      d.trail = [...d.trail.filter(({ time }) => e.timeStamp - time < RECENT), { x: e.clientX, time: e.timeStamp }];
      if (!d.side) {
        if (Math.hypot(dx, dy) < START) return;
        if (Math.abs(dx) < Math.abs(dy) * 1.2) return void (drag.current = null); // scrolling
        lift(main);
        try {
          main.setPointerCapture(e.pointerId);
        } catch {
          // The finger is already gone.
        }
      }
      const side = dx < 0 ? 'next' : 'back';
      if (side !== d.side) {
        d.side = side;
        d.card = cardOn(side);
        setUnder(d.card ?? null);
      }
      // With nothing on that side, the card pulls back like a rubber band.
      d.moved = d.card ? dx : dx * 0.18;
      main.style.transform = lean(d.moved);
      lag(main, d.moved);
      raise(nearness(d));
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointer) return;
      drag.current = null;
      if (!d.side) return;
      const far = Math.abs(d.moved);
      const [first, last] = [d.trail[0], d.trail.at(-1)];
      const speed = first && last && e.timeStamp - last.time < RECENT ? (last.x - first.x) / Math.max(8, last.time - first.time) : 0;
      const onward = d.side === 'next' ? -speed : speed; // below zero when the finger was on its way back
      if (e.type === 'pointerup' && d.card && onward > -FAST && ((far > FLICK && onward > FAST) || far > Math.min(main.clientWidth, 480) * 0.25)) return flyOff(main, d.moved, d.side, d.card);
      raise(0, true);
      lag(main, 0);
      const rest = () => {
        if (drag.current?.side || leaving.current) return; // picked up again meanwhile
        putDown(main);
        setUnder(null);
      };
      main.style.transform = '';
      if (prefersLessMotion()) return rest();
      const spring = main.animate([{ transform: lean(d.moved) }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
      whenDone(spring.finished, 480, () => {
        spring.cancel(); // if it is stuck, it would hold the card out of place
        rest();
      });
    };
    const key = (e: KeyboardEvent) => {
      const busy = e.target instanceof HTMLElement && e.target.matches('input, textarea, select');
      if (busy || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || document.querySelector('dialog[open]')) return;
      if (e.key === 'ArrowRight') deal('next');
      if (e.key === 'ArrowLeft') deal('back');
    };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', key);
    };
  });

  return { under: under?.recipe && createPortal(<UnderCard recipe={under.recipe} key={under.recipe.id} bar={Boolean(document.querySelector('.random-bar'))} />, document.body), deal };
}

/** The start of the other drink's page, placed exactly where the real one will be. */
function UnderCard({ recipe, bar }: { recipe: Recipe; bar: boolean }) {
  // Not getBoundingClientRect(): the top card may be tilted already.
  const { offsetLeft: left, offsetWidth: width } = document.getElementById('main')!;
  return (
    <div className="page recipe under-card" style={{ left: `${left}px`, width: `${width}px` }} aria-hidden="true" inert>
      <header className="page-head">
        <span className="icon-button"><Icon name="back" /></span>
        <h1>{recipe.name}</h1>
        <div className="page-actions">{(['star', 'share', 'dice'] as const).map((icon) => <span key={icon} className="icon-button"><Icon name={icon} /></span>)}</div>
      </header>
      {bar && <div className="random-bar" />}
      <RecipeHero recipe={recipe} />
    </div>
  );
}
