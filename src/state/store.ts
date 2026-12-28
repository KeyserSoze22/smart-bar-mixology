// ============================================================================
// APP STATE
// One small store shared by every screen.
//
// Workflow: a screen calls an action, the action replaces the state, every
// subscribed component redraws, and the new state is saved on the device.
// Nothing here ever leaves the device.
// ============================================================================
import { useMemo, useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { setOwnItems } from '../data/ingredients';
import { RECIPES } from '../data/recipes';
import type { OwnItem, Recipe } from '../data/types';
import { isLeftOut } from '../lib/leaveOut';
import type { Price } from '../lib/cost';
import { ZERO_EDITION } from '../lib/edition';
import { matchRecipe } from '../lib/match';
import { freeItemName } from '../lib/items';
import { freeName, plainName } from '../lib/names';
import { topCards } from '../lib/versions';
import type { Widget } from '../lib/widgets';
import { EMPTY, localSettings, MAX_RECENT, MAX_ROLLED, sanitize, sanitizeRecipe, type Pick, type Saved, type Settings, type Verdict } from './saved';

/** Both editions share one web address, so each keeps its own data. */
const KEY = ZERO_EDITION ? 'smart-bar-zero-v1' : 'smart-bar-v5';
/** The zero-proof edition never asks about age, and nothing can switch alcohol on. */
const locked = (saved: Saved): Saved => (ZERO_EDITION ? { ...saved, settings: { ...saved.settings, show: 'zero' } } : saved);
let state: Saved = structuredClone(EMPTY);
const listeners = new Set<() => void>();
/** Every change goes through here, so the ingredient list always knows the person's own ones. */
const become = (next: Saved): void => {
  state = next;
  setOwnItems(state.items);
};
/** What a brand-new or erased app looks like, with local units. */
const fresh = (): Saved => locked({ ...structuredClone(EMPTY), settings: localSettings(navigator.language) });

// --- Names ------------------------------------------------------------------
const BUILT_IN = RECIPES.map((r) => plainName(r.name));
/** Every name in use, except by the recipe that is being changed. */
const taken = (custom: Recipe[], except?: string): Set<string> => new Set([...BUILT_IN, ...custom.filter((r) => r.id !== except).map((r) => plainName(r.name))]);
export const nameTaken = (name: string, except?: string): boolean => taken(state.custom, except).has(plainName(name));
/** A name for a new recipe that no other drink has. */
export const newName = (name: string): string => freeName(name, taken(state.custom));
/** Older data and backups may hold twins, also of a drink the app got later. They are renamed, never removed. */
const distinct = (saved: Saved): Saved => ({ ...saved, custom: saved.custom.reduce<Recipe[]>((done, r) => [...done, { ...r, name: freeName(r.name, taken(done)) }], []) });

// --- Loading and saving -----------------------------------------------------
/** Reads saved data once at start-up, before the first render. */
export async function loadState(): Promise<void> {
  let raw: string | null = null;
  try {
    // Phones may clear web storage when space is low, so native builds read the
    // copy kept in the system's own preferences.
    raw = Capacitor.isNativePlatform() ? (await Preferences.get({ key: KEY })).value : localStorage.getItem(KEY);
    become(raw ? distinct(locked(sanitize(JSON.parse(raw), localSettings(navigator.language).currency))) : fresh());
  } catch {
    become(fresh()); // private mode or damaged data: start fresh
  }
}

function save(): void {
  // Without "Remember drinks I open", the history lasts until the app is closed.
  const raw = JSON.stringify(state.settings.remember ? state : { ...state, recent: [], rolled: [] });
  if (Capacitor.isNativePlatform()) {
    void Preferences.set({ key: KEY, value: raw });
    return;
  }
  try {
    localStorage.setItem(KEY, raw);
  } catch {
    // Storage is full or blocked. The app still works for this visit.
  }
}

function update(patch: Partial<Saved>): void {
  become({ ...state, ...patch });
  save();
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Subscribes a component to the whole saved state. */
export const useSaved = (): Saved => useSyncExternalStore(subscribe, () => state);
export const useSettings = (): Settings => useSaved().settings;
export const getSettings = (): Settings => state.settings;

// --- Derived data -----------------------------------------------------------
/** Built-in and personal recipes the person has chosen to see. */
export function useRecipes(): Recipe[] {
  const { custom, settings } = useSaved();
  return useMemo(() => {
    const all = custom.length ? [...RECIPES, ...custom].sort((a, b) => a.name.localeCompare(b.name, 'en')) : RECIPES;
    return settings.show === 'zero' ? all.filter((r) => r.base === 'none') : all;
  }, [custom, settings.show]);
}

/**
 * One card per drink, for lists: the version chosen as the main one. Without the drinks
 * the person leaves out in Settings; own recipes stay, and a search by name finds all.
 */
export function useDrinks(): Recipe[] {
  const recipes = useRecipes();
  const { main, settings: { avoid, strongest } } = useSaved();
  return useMemo(() => topCards(recipes, main).filter((r) => !isLeftOut(r, { avoid, strongest })), [recipes, main, avoid, strongest]);
}

/** Turns a saved list into a Set for quick lookups. */
export function useSetOf(list: string[]): ReadonlySet<string> {
  return useMemo(() => new Set(list), [list]);
}

/** Ids of the drinks the shelf can make right now, without swaps. */
export function useReady(): ReadonlySet<string> {
  const recipes = useRecipes();
  const { have } = useSaved();
  return useMemo(() => {
    const shelf = new Set(have);
    return new Set(shelf.size ? recipes.filter((r) => matchRecipe(r, shelf).status === 'ready').map((r) => r.id) : []);
  }, [recipes, have]);
}

// --- Undo -------------------------------------------------------------------
/** Remembers parts of the state. Call the result to put them back. */
export function undoPoint(...keys: (keyof Saved)[]): () => void {
  const before = Object.fromEntries(keys.map((k) => [k, state[k]])) as Partial<Saved>;
  return () => update(before);
}

// --- Actions ----------------------------------------------------------------
const toggled = (list: string[], id: string): string[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** A new shelf. Only what is on it can be low, and only what is not on it can be used up. */
const stocked = (have: string[], low = state.low, out = state.out) => ({ have, low: low.filter((id) => have.includes(id)), out: out.filter((id) => !have.includes(id)) });
export type Level = 'full' | 'low' | 'out';
export const levelOf = ({ low, out }: { low: string[]; out: string[] }, id: string): Level => (low.includes(id) ? 'low' : out.includes(id) ? 'out' : 'full');

export const actions = {
  toggleHave: (id: string) => update(stocked(toggled(state.have, id))),
  addHave: (ids: string[]) => update(stocked([...new Set([...state.have, ...ids])])),
  clearHave: () => update({ have: [], low: [], out: [] }),
  /** Low and used-up things show up on the shopping list by themselves. */
  setLevel: (id: string, level: Level) => {
    const [have, low, out] = [state.have, state.low, state.out].map((list) => list.filter((x) => x !== id)) as [string[], string[], string[]];
    update(stocked(level === 'out' ? have : [...have, id], level === 'low' ? [...low, id] : low, level === 'out' ? [...out, id] : out));
  },
  /** Off the shopping list, without buying it. */
  skipRestock: (id: string) => update({ low: state.low.filter((x) => x !== id), out: state.out.filter((x) => x !== id) }),
  toggleFavourite: (id: string) => update({ favourites: toggled(state.favourites, id) }),

  /** Zero servings removes the drink. */
  setServings: (id: string, servings: number) => {
    const others = state.menu.filter((m) => m.id !== id);
    if (servings <= 0) update({ menu: others });
    else if (others.length === state.menu.length) update({ menu: [...state.menu, { id, servings }] });
    else update({ menu: state.menu.map((m) => (m.id === id ? { id, servings: Math.min(99, servings) } : m)) });
  },
  /** Turning it off also forgets what is there. */
  setRemember: (remember: boolean) => update({ ...(remember ? {} : { recent: [], rolled: [] }), settings: { ...state.settings, remember } }),
  visit: (id: string) => {
    if (state.settings.remember && state.recent[0] !== id) update({ recent: [id, ...state.recent.filter((x) => x !== id)].slice(0, MAX_RECENT) });
  },
  /** Moves a randomly picked drink to the front of the random history. */
  rolled: (id: string) => update({ rolled: [id, ...state.rolled.filter((x) => x !== id)].slice(0, MAX_ROLLED) }),
  clearRolled: () => update({ rolled: [] }),
  setPick: (pick: Pick) => update({ pick }),
  /** After shopping: these are on the shelf now, so they leave the list. */
  bought: (ids: string[]) => update({ ...stocked([...new Set([...state.have, ...ids])], state.low.filter((x) => !ids.includes(x))), ticked: state.ticked.filter((x) => !ids.includes(x)) }),
  toggleTicked: (id: string) => update({ ticked: toggled(state.ticked, id) }),
  addExtra: (name: string) => update({ extras: [...new Set([...state.extras, name.trim().slice(0, 60)])].filter(Boolean) }),
  removeExtra: (name: string) => update({ extras: state.extras.filter((x) => x !== name) }),
  clearList: () => update({ menu: [], ticked: [], extras: [], low: [], out: [] }),

  setNote: (id: string, note: string) => {
    const notes = { ...state.notes };
    if (note.trim()) notes[id] = note.slice(0, 2000);
    else delete notes[id];
    update({ notes });
  },
  /** null means "not tried yet". Changing the verdict keeps the drink's place in the sky. */
  setTried: (id: string, verdict: Verdict | null) => {
    const tried = { ...state.tried };
    if (verdict) tried[id] = verdict;
    else delete tried[id];
    update({ tried });
  },
  /** null forgets the price. */
  setPrice: (id: string, price: Price | null) => {
    const prices = { ...state.prices };
    if (price) prices[id] = price;
    else delete prices[id];
    update({ prices });
  },
  /** null goes back to the standard home page. */
  setHome: (home: Widget[] | null) => update({ home }),
  setParty: (party: string) => update({ party: party.slice(0, 40) }),
  /** The whole plan at once: who comes, and how many of each drink. */
  planParty: (plan: { guests?: number; each?: number; menu?: Saved['menu'] }) => update(plan),
  /** Returns the recipe as it was saved: with another name if a drink already had this one. */
  saveRecipe: (recipe: Recipe): Recipe => {
    const named = { ...recipe, name: freeName(recipe.name, taken(state.custom, recipe.id)) };
    update({ custom: [...state.custom.filter((r) => r.id !== recipe.id), named] });
    return named;
  },
  /** Adds or changes an own ingredient, on the shelf too if wanted. Recipes that use it are worked out again. */
  saveItem: (item: OwnItem, onShelf = false): OwnItem => {
    const named = { ...item, name: freeItemName(item.name, state.items, item.id) };
    const items = [...state.items.filter((i) => i.id !== item.id), named];
    setOwnItems(items); // first, because the recipes are checked against it
    const custom = state.custom.map((r) => (r.lines.some((l) => l.id === item.id) ? (sanitizeRecipe(r) ?? r) : r));
    update({ items, custom, ...stocked([...new Set([...state.have, ...(onShelf ? [item.id] : [])])]) });
    return named;
  },
  /** Only for one that no recipe uses. Call the result to put it back. */
  deleteItem: (item: OwnItem): (() => void) => {
    const { [item.id]: price, ...prices } = state.prices;
    const [had, low, out] = [state.have, state.low, state.out].map((list) => list.includes(item.id));
    const without = (list: string[]) => list.filter((x) => x !== item.id);
    update({ items: state.items.filter((i) => i.id !== item.id), prices, have: without(state.have), low: without(state.low), out: without(state.out) });
    return () => {
      actions.saveItem(item, had);
      if (low || out) actions.setLevel(item.id, low ? 'low' : 'out');
      if (price) actions.setPrice(item.id, price);
    };
  },
  /** Which version of a drink the lists show. */
  setMain: (stack: string, id: string) => {
    const main = { ...state.main };
    if (id === stack) delete main[stack];
    else main[stack] = id;
    update({ main });
  },
  deleteRecipe: (id: string) => {
    actions.setTried(id, null);
    update({ custom: state.custom.filter((r) => r.id !== id), favourites: state.favourites.filter((x) => x !== id), menu: state.menu.filter((m) => m.id !== id), recent: state.recent.filter((x) => x !== id), rolled: state.rolled.filter((x) => x !== id), main: Object.fromEntries(Object.entries(state.main).filter(([, version]) => version !== id)) });
  },

  set: (patch: Partial<Settings>) => update({ settings: { ...state.settings, ...patch } }),

  exportData: (): string => JSON.stringify(state, null, 2),
  /** Replaces everything with a backup, but keeps the age answer. */
  importData: (raw: string): boolean => {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null || !('version' in parsed)) return false;
      const next = distinct(sanitize(parsed, state.settings.currency));
      update({ ...next, settings: { ...next.settings, show: state.settings.show } });
      return true;
    } catch {
      return false;
    }
  },
  eraseAll: () => update(fresh()),
};
