// ============================================================================
// CALORIE COUNTER
// Calories on number drums, like the mileage in an old car. The drums turn whenever the
// number changes, so in the lab they run along while you change the parts.
// ============================================================================
import { roundCalories } from '../lib/energy';

const DIGITS = '0123456789'.split('');

/** `waiting` keeps it at zero, for the card under the one you see. It starts to turn on the page. */
export function Counter({ kcal, waiting }: { kcal: number; waiting?: boolean | undefined }) {
  const shown = roundCalories(kcal);
  const digits = String(waiting ? 0 : Math.min(9999, shown)).padStart(4, '0').split('');
  return (
    <p className="counter" role="img" aria-label={`About ${shown} calories`}>
      <span>About</span>
      <span className="drums">{digits.map((digit, i) => <i key={i} style={{ '--n': digit } as React.CSSProperties}><b>{DIGITS.map((d) => <s key={d}>{d}</s>)}</b></i>)}</span>
      <span>calories</span>
    </p>
  );
}
