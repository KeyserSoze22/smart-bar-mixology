// ============================================================================
// THE RANDOM BUTTON AND ITS HISTORY
// The same button sits at the top of every main screen and every drink. Each tap opens a
// new address, so Back returns to the drink before; the history reaches further back
// and is still there after the app was closed. Swiping (Deck.tsx) walks through both.
// ============================================================================
import type { ReactNode } from 'react';
import { BASE_LABELS, PICK_LABELS, STYLE_LABELS } from '../data/labels';
import type { Recipe } from '../data/types';
import { tap } from '../lib/device';
import { dealNext, warp } from '../lib/motion';
import { pickRandom } from '../lib/random';
import { below, canGoBack, go, goBack, swap } from '../state/router';
import type { Pick } from '../state/saved';
import { actions, undoPoint, useDrinks, useReady, useRecipes, useSaved } from '../state/store';
import { useDeck, type Card, type Side } from './Deck';
import { DrinkArt } from './DrinkArt';
import { Choice, Icon, IconButton, Sheet, tint, toast } from './ui';

/** Drinks to choose from, and the words for them. */
export interface Source {
  ids: ReadonlySet<string>;
  label: string;
}

/** What this run of random drinks started from, such as a filter, so the next tap keeps to it. */
let source: Source | null = null;
/** Words for what the last pick was made from. */
let pickedFrom = '';

/** Which drink followed which, so going back and then forward returns to the same one. */
const after = new Map<string, string>();

interface Options {
  /** Only these, for example what the filters show. */
  from?: Source | undefined;
  /** The drink on the screen. */
  current?: string;
  /** Without stars, for a plain change of tab. */
  plain?: boolean;
}

interface Picked {
  recipe: Recipe;
  words: string;
}

function usePicker(current?: string) {
  const recipes = useRecipes();
  const drinks = useDrinks();
  const ready = useReady();
  const { rolled, tried, pick } = useSaved();
  /** Picks a drink, without opening it yet. */
  const choose = (): Picked | undefined => {
    const within = source ? recipes.filter((r) => source!.ids.has(r.id)) : drinks;
    const chosen = pick === 'ready' ? within.filter((r) => ready.has(r.id)) : pick === 'new' ? within.filter((r) => !tried[r.id]) : within;
    // A choice that leaves nothing is better ignored than answered with silence.
    const recipe = pickRandom(chosen.length ? chosen : within, { rolled, tried, current });
    return recipe && { recipe, words: [source?.label, chosen.length && pick !== 'all' ? PICK_LABELS[pick].toLowerCase() : ''].filter(Boolean).join(', ') };
  };
  const open = ({ recipe: { id }, words }: Picked, show: (address: string) => void = go) => {
    pickedFrom = words;
    if (current) after.set(current, id);
    after.delete(id);
    actions.rolled(id);
    show(`/random/${id}`);
  };
  return { recipes, rolled, pick, choose, open };
}

const nothing = () => toast('There is no other drink to pick from');

/** Returns the function that picks a drink and opens it. */
export function useDice({ from, current, plain }: Options): (show?: (address: string) => void) => void {
  const { choose, open } = usePicker(current);
  return (show) => {
    source = from ?? null;
    const next = choose();
    if (!next) return nothing();
    tap();
    if (!plain) warp();
    dealNext();
    open(next, show);
  };
}

const Dice = ({ onClick }: { onClick: () => void }) => <span className="dice"><IconButton icon="dice" label="Surprise me" onClick={onClick} /></span>;

export function DiceButton(options: Options) {
  const roll = useDice(options);
  return <Dice onClick={() => roll()} />;
}

/**
 * Any drink as a card in a deck. On the left is another random drink. On the right is
 * where you came from: the drink before, or the list this one was opened from.
 */
export function useRandomDeck(id: string, random: boolean): { under: ReactNode; dice: ReactNode; deal: (side: Side, card?: Card) => void } {
  const { recipes, rolled, pick, choose, open } = usePicker(id);
  const { favourites } = useSaved();
  const find = (other: string | undefined) => recipes.find((r) => r.id === other);
  const past = rolled.filter(find);
  const place = random ? past.indexOf(id) : -1; // opened from a list, it has no place in the history

  const fresh = (): Card | undefined => {
    if (!random) source = null; // a filter from an earlier run no longer counts
    const next = choose();
    return next && { recipe: next.recipe, open: () => open(next) };
  };
  const look = (side: Side): Card | undefined => {
    if (side === 'next') {
      // After going back, forward means the drinks already seen. Then new ones.
      const newer = random ? find(after.get(id) ?? past[place - 1]) : undefined;
      return newer ? { recipe: newer, open: () => go(`/random/${newer.id}`) } : fresh();
    }
    const beneath = find(/^#\/(?:random|drink)\/([^/]+)$/.exec(below())?.[1]);
    const older = beneath ?? (random ? find(past[place + 1]) : undefined);
    // Before the first drink comes the screen it was opened from.
    if (!older) return canGoBack() ? { open: goBack } : undefined;
    return {
      recipe: older,
      open: () => {
        after.set(older.id, id);
        if (beneath) window.history.back();
        else swap(`/random/${older.id}`); // from an earlier visit, so Back cannot reach it
      },
    };
  };
  const { under, deal } = useDeck(true, `${pick} ${rolled.length}`, look, { on: favourites.includes(id), toggle: () => actions.toggleFavourite(id) });
  const roll = () => {
    const next = fresh();
    if (next) deal('next', next);
    else nothing();
  };
  return { under, deal, dice: <Dice onClick={roll} /> };
}

/** Shown until people know. */
export function SwipeHint() {
  return useSaved().rolled.length <= 5 && <small className="swipe-hint">Swipe left for another drink, right to go back. Pull down and hold to favorite</small>;
}

/** Shown above a drink that was picked at random. */
export function RandomBar({ onHistory }: { onHistory: () => void }) {
  return (
    <div className="random-bar">
      <p>Random pick{pickedFrom && <>: {pickedFrom}</>}<SwipeHint /></p>
      <button type="button" className="text-button" aria-haspopup="dialog" onClick={onHistory}><Icon name="history" />History</button>
    </div>
  );
}

/** Longest list worth scrolling through. */
const SHOWN = 100;

export function RandomHistory({ current, onClose }: { current?: string; onClose: () => void }) {
  const recipes = useRecipes();
  const ready = useReady();
  const { rolled, pick } = useSaved();
  const drinks = rolled.flatMap((id) => recipes.find((r) => r.id === id) ?? []).slice(0, SHOWN);
  const clear = () => {
    const undo = undoPoint('rolled');
    actions.clearRolled();
    onClose();
    toast('Random history cleared', { label: 'Undo', run: undo });
  };
  const choices = (Object.entries(PICK_LABELS) as [Pick, string][]).filter(([id]) => id !== 'ready' || ready.size > 0);
  return (
    <Sheet
      title="Random drinks"
      onClose={onClose}
      footer={<><button type="button" className="button quiet" disabled={!drinks.length} onClick={clear}>Clear</button><button type="button" className="button primary" onClick={onClose}>Done</button></>}
    >
      <h3>Pick from</h3>
      <Choice<Pick> label="Pick from" value={choices.some(([id]) => id === pick) ? pick : 'all'} options={choices} onChange={actions.setPick} />
      <p className="small">No drink comes back until you have seen the others. Drinks you marked “Not for me” are skipped.</p>
      <h3>Earlier picks</h3>
      {drinks.length ? (
        <ul className="sky-list rolled">
          {drinks.map((r) => (
            <li key={r.id} style={tint(r)}>
              {/* Replacing the sheet's own history entry means Back returns to this drink once. */}
              <a href={`#/random/${r.id}`} aria-current={r.id === current ? 'true' : undefined} onClick={(e) => { e.preventDefault(); if (r.id === current) onClose(); else window.location.replace(`#/random/${r.id}`); }}>
                <DrinkArt {...r} crop />{r.name}<small>{r.base === 'none' ? STYLE_LABELS[r.style] : BASE_LABELS[r.base]}</small>
              </a>
            </li>
          ))}
        </ul>
      ) : <p className="small">Nothing yet. Tap the dice.</p>}
    </Sheet>
  );
}
