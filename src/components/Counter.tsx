// ============================================================================
// CALORIE COUNTER
// A small, flat display like a pocket calculator's. Each digit is made of seven bars.
// ============================================================================
import { roundCalories } from '../lib/energy';

/** Top, upper right, lower right, bottom, lower left, upper left, middle. In a box of 10 x 17. */
const BARS = ['M2.5 1h5', 'M9 2.5v4.5', 'M9 10v4.5', 'M2.5 16h5', 'M1 10v4.5', 'M1 2.5v4.5', 'M2.5 8.5h5'];
/** The bars that are lit for 0 to 9. */
const LIT = ['012345', '12', '01346', '01236', '1256', '02356', '023456', '012', '0123456', '012356'];

export function Counter({ kcal }: { kcal: number }) {
  const shown = roundCalories(kcal);
  const digits = String(shown).split('');
  return (
    <p className="counter" role="img" aria-label={`About ${shown} calories`}>
      <span>About</span>
      <svg viewBox={`0 0 ${digits.length * 14 - 4} 17`} className="lcd" focusable="false">
        {digits.map((digit, i) => <path key={i} d={[...LIT[Number(digit)]!].map((bar) => BARS[Number(bar)]).join('')} transform={`translate(${i * 14} 0)`} />)}
      </svg>
      <span>calories</span>
    </p>
  );
}
