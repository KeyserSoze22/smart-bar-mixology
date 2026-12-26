// ============================================================================
// SCREEN CHANGES
// Animates from one screen to the next with the browser's View Transitions.
// When a card is opened, its picture grows into the recipe's picture, and it
// shrinks back on return.
//
// Workflow: name the picture on the old screen, let the browser photograph it,
// draw the new screen, name the matching picture there, and let it animate.
// Browsers without the feature, and people who prefer less motion, just get the
// new screen. No screen depends on this.
// ============================================================================

const NAME = 'drink-art';
const root = document.documentElement;
export const prefersLessMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The drink an address shows, if it shows one. */
const drinkIn = (address: string): string | undefined => /^#\/drink\/([^/]+)$/.exec(address)?.[1];
/** Tabs are level 0; recipes, guides and forms sit one level deeper. */
const depth = (address: string): number => (/^#\/(drink|edit|settings|learn\/.)/.test(address) ? 1 : 0);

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

/** Runs `update`, which must draw the new screen before it returns. */
export function changeScreen(from: string, to: string, update: () => void): void {
  const steps = depth(to) - depth(from);
  root.dataset.nav = steps > 0 ? 'forward' : steps < 0 ? 'back' : 'across';
  delete root.dataset.shared;
  if (!document.startViewTransition || prefersLessMotion() || document.visibilityState === 'hidden') return update();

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
  const finish = () => {
    if (after) after.style.viewTransitionName = '';
  };
  transition.finished.then(finish, finish);
  // A quick second tap skips the animation, which is fine.
  transition.ready.catch(() => {});
  transition.updateCallbackDone.catch(() => {});
}
