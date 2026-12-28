// ============================================================================
// SCREENS THAT SHARE A TAB
// "My bar" holds what you can make, your shelf and the shopping list. "Learn" holds the
// guides and the ratio lab. Each keeps its own address, so links and Back work as usual.
// ============================================================================
import { rememberBarView, type BarView } from '../lib/barView';
import { go } from '../state/router';
import { useDrinks, useReady, useSaved } from '../state/store';
import { Choice } from './ui';

const openBar = (view: BarView) => {
  rememberBarView(view);
  go('/bar');
};

/** `onView` switches between the two views on "My bar" itself. */
export function BarHalves({ value, onView = openBar }: { value: BarView | 'list'; onView?: (view: BarView) => void }) {
  const { have } = useSaved();
  const makeable = useReady();
  const ready = useDrinks().filter((r) => makeable.has(r.id)).length; // one for each drink, as on the page
  return (
    <Choice<BarView | 'list'> label="View" value={value} onChange={(view) => (view === 'list' ? go('/list') : onView(view))}
      options={[...(have.length ? [['drinks', `Can make (${ready})`]] as const : []), ['shelf', have.length ? `My shelf (${have.length})` : 'My shelf'], ['list', 'To buy']]} />
  );
}

export const LearnHalves = ({ value }: { value: 'learn' | 'lab' }) => (
  <Choice label="View" value={value} options={[['learn', 'Guides'], ['lab', 'Ratio lab']]} onChange={(view) => go(`/${view}`)} />
);
