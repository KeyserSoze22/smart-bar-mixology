// ============================================================================
// A DECK OF CARDS
// Swipe a drink away to see the one underneath. Left is the next drink, right is the one
// before. Arrow keys do the same on a computer, and the dice and the Back button do it
// for people who cannot or do not want to swipe. The edge a drink comes from glows: warm
// colors on the left for the one before, cool ones on the right for the next.
//
// Pulled down from the top of the page and held there, the card adds its drink to the
// favorites or takes it out again. The star button at the top does the same.
//
// Workflow: when a sideways drag starts, the screen becomes a card that follows the
// finger, and the other drink is drawn under it. Let go far or fast enough and the card
// flies off, and only then does the address change. Otherwise it springs back.
// ============================================================================
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import type { Recipe } from '../data/types';
import { tap, thud } from '../lib/device';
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

/** What pulling the card down and holding it changes. */
export interface Hold {
  on: boolean;
  toggle: () => void;
}

/** Things that use a sideways drag themselves. */
const OWN_DRAG = '.scroller, input, textarea, select, dialog';
/** Pixels before a drag counts as one, and before a quick flick counts. */
const START = 10;
const FLICK = 36;
/** A flick is judged by its last moment (ms), at this speed (pixels per ms). A gentle swipe is about 0.3. */
const RECENT = 90;
const FAST = 0.2;
/** How far down the finger goes before holding counts, and for how long (ms). */
const PULL = 84;
const HOLD = 480;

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

/** The lifted card's own background on its way out, see `settle`. */
let fading: Animation | undefined;

/** Turns the screen into a card the size of the window, wherever it is scrolled to. */
function lift(main: HTMLElement): void {
  fading?.cancel();
  main.style.setProperty('--seen', `${window.scrollY - main.offsetTop}px`);
  main.classList.add('lifted');
}
function putDown(main: HTMLElement): void {
  lag(main, 0);
  main.classList.remove('lifted');
  main.style.transform = '';
}

type Pull = 'pull' | 'hold' | 'done';
interface Drag {
  pointer: number;
  x: number;
  y: number;
  /** Where the finger was during the last moment. */
  trail: { x: number; time: number }[];
  moved: number;
  side: Side | null;
  card: Card | undefined;
  /** It began at the very top of the page, where pulling down scrolls nothing. */
  top: boolean;
  pull: Pull | null;
  timer?: ReturnType<typeof setTimeout>;
}

/**
 * `look` says which drink lies on a side. `version` is anything that changes the answer:
 * until it does, dragging back and forth keeps showing the same drink.
 */
export function useDeck(on: boolean, version: string, look: (side: Side) => Card | undefined, hold: Hold): { under: ReactNode; deal: (side: Side, card?: Card) => void } {
  const [under, setUnder] = useState<Card | null>(null);
  const [pull, setPull] = useState<Pull | null>(null);
  const star = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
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

  /** Lights the edge the other drink comes from: 0 is dark, 1 is full. */
  const shine = (side: Side, part: number) => {
    if (!glow.current) return;
    glow.current.dataset.side = side;
    glow.current.style.setProperty('--shine', String(Math.min(1, part)));
  };
  const nearness = (d: Drag): number => Math.abs(d.moved) / (window.innerWidth * 0.6);
  // The other drink is drawn a moment after the finger moved; it must not wait for the next move.
  useLayoutEffect(() => {
    if (under && drag.current?.side) raise(nearness(drag.current));
  }, [under]);

  /** Back to a normal page. The lower card goes first: only the lifted one hides it. Then the
   *  lifted card's background fades, so the stars behind the page do not jump back in. */
  const settle = (main: HTMLElement) => {
    flushSync(() => setUnder(null));
    if (prefersLessMotion()) return putDown(main);
    const fade = (fading = main.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards', pseudoElement: '::before' }));
    whenDone(fade.finished, 400, () => {
      if (!drag.current?.side && !drag.current?.pull && !leaving.current) putDown(main); // else picked up again
      fade.cancel();
    });
  };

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
        settle(main);
      }, 800);
    };
    if (prefersLessMotion()) return land();
    raise(1, true);
    // It flares up as the card leaves, and is gone when the next one lies there.
    const lit = Number(glow.current?.style.getPropertyValue('--shine') || 0);
    shine(side, 0);
    glow.current?.animate([{ opacity: lit }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: 420 });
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

  // --- Pull down and hold
  const pullDown = (main: HTMLElement, d: Drag, by: number) => {
    const rests = d.pull === 'done';
    main.style.transform = `translateY(${Math.min(120, Math.max(0, by) * 0.62)}px)`;
    star.current?.style.setProperty('--pulled', String(Math.min(1, Math.max(0, by) / PULL)));
    if (rests) return;
    if (by >= PULL && !d.timer) {
      d.pull = 'hold';
      setPull('hold');
      d.timer = setTimeout(() => {
        d.pull = 'done';
        thud();
        hold.toggle();
        setPull('done');
      }, HOLD);
    } else if (by < PULL * 0.7 && d.timer) {
      clearTimeout(d.timer);
      delete d.timer;
      d.pull = 'pull';
      setPull('pull');
    }
  };
  // Leaving the screen with a finger still on it must not change anything later.
  useLayoutEffect(() => () => clearTimeout(drag.current?.timer), []);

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
      drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, trail: [{ x: e.clientX, time: e.timeStamp }], moved: 0, side: null, card: undefined, top: window.scrollY <= 1, pull: null };
    };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointer) return;
      const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
      d.trail = [...d.trail.filter(({ time }) => e.timeStamp - time < RECENT), { x: e.clientX, time: e.timeStamp }];
      if (d.pull) return pullDown(main, d, dy);
      if (!d.side) {
        if (Math.hypot(dx, dy) < START) return;
        const down = Math.abs(dx) < Math.abs(dy) * 1.2;
        if (down && !(d.top && dy > 0)) return void (drag.current = null); // scrolling
        lift(main);
        try {
          main.setPointerCapture(e.pointerId);
        } catch {
          // The finger is already gone.
        }
        if (down) {
          d.pull = 'pull';
          setPull('pull');
          return pullDown(main, d, dy);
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
      // Full strength where letting go changes the drink. Nothing on that side, no light.
      shine(side, d.card ? Math.abs(dx) / (Math.min(main.clientWidth, 480) * 0.3) : 0);
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointer) return;
      drag.current = null;
      if (d.pull) {
        clearTimeout(d.timer);
        const from = main.style.transform;
        main.style.transform = '';
        const rest = () => {
          if (!drag.current?.side && !drag.current?.pull && !leaving.current) settle(main);
          if (!drag.current?.pull) setPull(null);
        };
        if (prefersLessMotion()) return rest();
        const spring = main.animate([{ transform: from }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)' });
        star.current?.style.setProperty('--pulled', '0');
        return whenDone(spring.finished, 460, () => {
          spring.cancel();
          rest();
        });
      }
      if (!d.side) return;
      const far = Math.abs(d.moved);
      const [first, last] = [d.trail[0], d.trail.at(-1)];
      const speed = first && last && e.timeStamp - last.time < RECENT ? (last.x - first.x) / Math.max(8, last.time - first.time) : 0;
      const onward = d.side === 'next' ? -speed : speed; // below zero when the finger was on its way back
      if (e.type === 'pointerup' && d.card && onward > -FAST && ((far > FLICK && onward > FAST) || far > Math.min(main.clientWidth, 480) * 0.25)) return flyOff(main, d.moved, d.side, d.card);
      raise(0, true);
      shine(d.side, 0);
      lag(main, 0);
      const rest = () => {
        if (drag.current?.side || leaving.current) return; // picked up again meanwhile
        settle(main);
      };
      main.style.transform = '';
      if (prefersLessMotion()) return rest();
      const spring = main.animate([{ transform: lean(d.moved) }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
      whenDone(spring.finished, 480, () => {
        spring.cancel(); // if it is stuck, it would hold the card out of place
        rest();
      });
    };
    // The browser would take a pull at the top for scrolling and end the drag. It asks only
    // once, with the first movement, so this decides before `move` does.
    const claim = (e: TouchEvent) => {
      const d = drag.current;
      const finger = e.touches[0];
      if (!d?.top || !finger || e.touches.length > 1 || !e.cancelable) return;
      if (d.pull || finger.clientY - d.y > Math.abs(finger.clientX - d.x)) e.preventDefault();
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
    main.addEventListener('touchmove', claim, { passive: false });
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', key);
      main.removeEventListener('touchmove', claim);
    };
  });

  const layers = createPortal(
    <>
      {under?.recipe && <UnderCard recipe={under.recipe} key={under.recipe.id} bar={Boolean(document.querySelector('.random-bar'))} />}
      <div ref={glow} className="edge-glow" aria-hidden="true" />
      {pull && (
        <div ref={star} className="hold-star" data-state={pull} aria-hidden="true">
          <span><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" pathLength="1" /></svg><Icon name="star" filled={hold.on} /></span>
          <b>{pull === 'done' ? (hold.on ? 'Added to favorites' : 'Removed from favorites') : hold.on ? 'Hold to unfavorite' : 'Hold to favorite'}</b>
        </div>
      )}
    </>,
    document.body,
  );
  return { under: layers, deal };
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
