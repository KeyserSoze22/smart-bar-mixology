// ============================================================================
// TILT
// On a computer, a drink card leans toward the mouse and its shine follows. This only
// says where the mouse is, from -1 to 1 across the card; the stylesheet does the rest.
// ============================================================================
import { prefersLessMotion } from './motion';

export function followMouse(): void {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let card: HTMLElement | null = null;
  document.addEventListener('pointermove', (e) => {
    const over = e.target instanceof Element && !prefersLessMotion() ? e.target.closest<HTMLElement>('.card, .today, .hero, .tile, .spirit') : null;
    if (over !== card) for (const name of ['--x', '--y']) card?.style.removeProperty(name);
    card = over;
    if (!card) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty('--x', (((e.clientX - box.left) / box.width) * 2 - 1).toFixed(2));
    card.style.setProperty('--y', (((e.clientY - box.top) / box.height) * 2 - 1).toFixed(2));
  }, { passive: true });
}
