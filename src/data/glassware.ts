// ============================================================================
// GLASSWARE
// Capacity is brim volume in oz. A test checks that every drink fits its glass.
// ============================================================================
import type { GlassId } from './types';

export interface Glass {
  name: string;
  oz: number;
  about: string;
}

export const GLASSES: Record<GlassId, Glass> = {
  coupe: { name: 'Coupe', oz: 7, about: 'Stemmed and shallow. For shaken or stirred drinks served without ice.' },
  martini: { name: 'Martini glass', oz: 7, about: 'The V shape shows off clear drinks. Use a small one so the drink stays cold.' },
  rocks: { name: 'Rocks glass', oz: 11, about: 'Short and heavy. For drinks over ice, or built in the glass.' },
  highball: { name: 'Highball glass', oz: 12, about: 'Tall and straight, for spirit plus a mixer.' },
  collins: { name: 'Collins glass', oz: 14, about: 'Taller and narrower than a highball, so bubbles last longer.' },
  hurricane: { name: 'Hurricane glass', oz: 16, about: 'Tall and curved, for tropical and frozen drinks.' },
  wine: { name: 'Wine glass', oz: 16, about: 'A large bowl leaves room for ice and aroma in a spritz.' },
  flute: { name: 'Flute', oz: 7, about: 'Keeps sparkling drinks lively.' },
  mug: { name: 'Heatproof mug', oz: 10, about: 'For hot drinks. Warm it first.' },
  copper: { name: 'Mule mug', oz: 16, about: 'Copper or steel, and it frosts quickly. Any tall glass works.' },
  julep: { name: 'Julep cup', oz: 12, about: 'Metal, so a frost forms on the outside. Hold it by the rim.' },
  margarita: { name: 'Margarita glass', oz: 13, about: 'A wide rim with plenty of room for salt.' },
  tiki: { name: 'Tiki mug', oz: 16, about: 'Ceramic and opaque. A tall glass does the same job.' },
  pint: { name: 'Pint glass', oz: 16, about: 'For beer drinks, floats and big savory builds.' },
};
