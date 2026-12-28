// ============================================================================
// TEXT SIZE, STARS AND LESS ANIMATION, as chosen in Settings
// Every size in the styles hangs on the page's text size, so one value changes all.
// Less animation switches the same rules as the device's own setting: the styles hold
// two "prefers-reduced-motion" blocks, and here one is turned off and the other on.
// ============================================================================
import type { Settings } from '../state/saved';

export function applyLook({ textSize, lessMotion, sky }: Pick<Settings, 'textSize' | 'lessMotion' | 'sky'>): void {
  const { dataset } = document.documentElement;
  dataset.text = textSize;
  dataset.stars = sky ? 'on' : 'off';
  if ((dataset.motion === 'less') === lessMotion) return;
  dataset.motion = lessMotion ? 'less' : '';
  for (const rule of [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules])) {
    if (!(rule instanceof CSSMediaRule)) continue;
    const wants = /prefers-reduced-motion:\s*(reduce|no-preference)/.exec(rule.media.mediaText)?.[1] ?? switched.get(rule);
    if (!wants) continue;
    switched.set(rule, wants);
    rule.media.mediaText = !lessMotion ? `(prefers-reduced-motion: ${wants})` : wants === 'reduce' ? 'all' : 'not all';
  }
}

/** What the changed blocks said before. */
const switched = new WeakMap<CSSMediaRule, string>();
