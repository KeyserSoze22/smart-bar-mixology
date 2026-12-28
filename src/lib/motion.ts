// ============================================================================
// SCREEN CHANGES
// Animates from one screen to the next with the browser's View Transitions.
// When a card is opened, its picture grows into the recipe's picture, and it
// shrinks back on return.
//
// Workflow: name the picture on the old screen, let the browser photograph it,
// draw the new screen, name the matching picture there, and let it animate.
// Safari and browsers without the feature get a plain slide instead. People who
// prefer less motion just get the new screen. No screen depends on this.
// ============================================================================

const NAME = 'drink-art';
const root = document.documentElement;
/** Asked for in Settings, or by the device. */
export const prefersLessMotion = (): boolean => root.dataset.motion === 'less' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Goes on when an animation has ended, or after `ms` on a device too busy to draw it.
 * Nothing may depend on an animation alone: a slow phone would be stuck on it.
 */
export function whenDone(ended: Promise<unknown>, ms: number, next: () => void): void {
  let over = false;
  const go = () => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    next();
  };
  const timer = setTimeout(go, ms);
  ended.then(go, go);
}

/**
 * Safari's engine, which also runs every iPhone browser and the iOS app. It has
 * View Transitions, but the page crashes if the screen changes while one is
 * running, such as tapping a filter straight after a tab. The crash repeats every
 * time in WebKit 27.2, so the vendor is checked: the feature itself looks present.
 * `npx playwright test --project=iphone` covers it.
 */
const isWebKit = navigator.vendor.startsWith('Apple');

/** The plain version: the new screen fades in from the side it comes from. */
function slideIn(steps: number): void {
  const from = steps === 0 ? 'none' : `translateX(${steps > 0 ? 28 : -28}px)`;
  document.getElementById('main')?.animate?.([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
}

// --- A random drink ----------------------------------------------------------
/** The next screen comes in like a card that is dealt. Call it just before changing the address. */
let dealing = false;
export function dealNext(): void {
  dealing = true;
}
function dealIn(): void {
  document.getElementById('main')?.animate?.([{ opacity: 0, transform: 'perspective(1400px) translateX(46%) rotateY(-14deg) rotate(4deg)' }, { opacity: 1, offset: 0.35 }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
}

/** Stars streak past while the card lands. They are see-through: nobody waits for them. */
let landing: ReturnType<typeof setTimeout> | undefined;
export function warp(): void {
  if (prefersLessMotion() || document.visibilityState === 'hidden') return;
  // Tapping faster than the stars fly starts them over.
  clearTimeout(landing);
  document.querySelector('.warp')?.remove();
  const sky = document.createElement('div');
  sky.className = 'warp';
  sky.ariaHidden = 'true';
  for (let i = 0; i < 44; i++) {
    const streak = document.createElement('i');
    // Steps of the golden angle spread the streaks evenly without looking regular.
    streak.style.rotate = `${i * 137.5}deg`;
    streak.style.setProperty('--start', `${4 + ((i * 7) % 11) * 1.6}vmax`);
    streak.style.setProperty('--wait', `${(i % 9) * 22}ms`);
    sky.append(streak);
  }
  document.body.append(sky);
  landing = setTimeout(() => sky.remove(), 800);
}

/** The drink an address shows, if it shows one. */
const drinkIn = (address: string): string | undefined => /^#\/(?:drink|random)\/([^/]+)$/.exec(address)?.[1];
/** Tabs are level 0, the list of all drinks lies just below, and recipes, guides and forms sit one level deeper. */
const depth = (address: string): number => (address.startsWith('#/all') ? 0.5 : /^#\/(drink|random|edit|settings|sky|taste|party|menu|scan|learn\/.)/.test(address) ? 1 : 0);

/** The picture on a visible card for this drink, preferring the one tapped. */
function cardArt(drink: string | undefined): SVGElement | null {
  if (!drink) return null;
  const links = [...document.querySelectorAll<HTMLElement>(`.card a[href="#/drink/${CSS.escape(drink)}"], .today[href="#/drink/${CSS.escape(drink)}"]`)];
  const visible = links.filter((link) => {
    const { top, bottom } = link.getBoundingClientRect();
    return bottom > 0 && top < window.innerHeight;
  });
  const link = visible.find((l) => l === document.activeElement) ?? visible[0];
  return link?.querySelector<SVGElement>('.art') ?? null;
}

const heroArt = (): SVGElement | null => document.querySelector<SVGElement>('.recipe .hero .art');

const isRandom = (address: string): boolean => address.startsWith('#/random/');
/** Going back in the deck: the card from before comes in from the side it left to. */
function dealBack(): void {
  document.getElementById('main')?.animate?.([{ transform: 'perspective(1400px) translateX(-110%) rotateY(16deg) rotate(-7deg)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
}

let running: ViewTransition | null = null;
/** Jumps to the end of a screen change, for someone who is already doing the next thing. */
export const endScreenChange = (): void => running?.skipTransition();

/** Runs `update`, which must draw the new screen before it returns. */
export function changeScreen(from: string, to: string, update: () => void): void {
  const steps = depth(to) - depth(from);
  root.dataset.nav = steps > 0 ? 'forward' : steps < 0 ? 'back' : 'across';
  delete root.dataset.shared;
  const swiped = Boolean(root.dataset.deck); // see Deck.tsx: the card has already left the screen
  delete root.dataset.deck;
  const dealt = dealing && !swiped && !prefersLessMotion();
  dealing = false;
  if (dealt) {
    root.dataset.nav = 'deck';
    update();
    return dealIn();
  }
  if (swiped || (isRandom(from) && isRandom(to) && !prefersLessMotion())) {
    root.dataset.nav = 'deck';
    root.dataset.shared = 'true'; // the drink is not poured again
    update();
    if (!swiped) dealBack();
    // A drink was already in view under the card; anything else comes up out of the dark.
    else if (!drinkIn(to) && !prefersLessMotion()) document.getElementById('main')?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    return;
  }
  if (prefersLessMotion() || document.visibilityState === 'hidden') return update();
  if (isWebKit || !document.startViewTransition) {
    update();
    return slideIn(steps);
  }

  // A name may only be used once per screen, so only one picture ever has it.
  const before = cardArt(drinkIn(to)) ?? (drinkIn(from) ? heroArt() : null);
  if (before) before.style.viewTransitionName = NAME;
  let after: SVGElement | null = null;
  const transition = document.startViewTransition(() => {
    if (before) before.style.viewTransitionName = '';
    update();
    after = drinkIn(to) ? heroArt() : cardArt(drinkIn(from));
    if (before && after) {
      after.style.viewTransitionName = NAME;
      root.dataset.shared = 'true'; // the picture is already moving, so it does not also fill
    }
  });
  running = transition;
  const finish = () => {
    if (running === transition) running = null;
    if (after) after.style.viewTransitionName = '';
  };
  transition.finished.then(finish, finish);
  // A quick second tap skips the animation, which is fine.
  transition.ready.catch(() => {});
  transition.updateCallbackDone.catch(() => {});
}
