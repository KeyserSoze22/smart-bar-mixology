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
import { RECIPES } from '../data/recipes';
import type { Recipe } from '../data/types';
import { EMPTY, sanitize, type Saved, type Settings } from './saved';

const KEY = 'smart-bar-v5';
let state: Saved = structuredClone(EMPTY);
const listeners = new Set<() => void>();

// --- Loading and saving -----------------------------------------------------
/** Reads saved data once at start-up, before the first render. */
export async function loadState(): Promise<void> {
  let raw: string | null = null;
  try {
    // Phones may clear web storage when space is low, so native builds read the
    // copy kept in the system's own preferences.
    raw = Capacitor.isNativePlatform() ? (await Preferences.get({ key: KEY })).value : localStorage.getItem(KEY);
    state = sanitize(raw ? JSON.parse(raw) : null);
  } catch {
    state = structuredClone(EMPTY); // private mode or damaged data: start fresh
  }
}

function save(): void {
  const raw = JSON.stringify(state);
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
  state = { ...state, ...patch };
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

/** Turns a saved list into a Set for quick lookups. */
export function useSetOf(list: string[]): ReadonlySet<string> {
  return useMemo(() => new Set(list), [list]);
}

// --- Actions ----------------------------------------------------------------
const toggled = (list: string[], id: string): string[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export const actions = {
  toggleHave: (id: string) => update({ have: toggled(state.have, id) }),
  addHave: (ids: string[]) => update({ have: [...new Set([...state.have, ...ids])] }),
  clearHave: () => update({ have: [] }),
  toggleFavourite: (id: string) => update({ favourites: toggled(state.favourites, id) }),

  /** Zero servings removes the drink. */
  setServings: (id: string, servings: number) => {
    const others = state.menu.filter((m) => m.id !== id);
    if (servings <= 0) update({ menu: others });
    else if (others.length === state.menu.length) update({ menu: [...state.menu, { id, servings }] });
    else update({ menu: state.menu.map((m) => (m.id === id ? { id, servings: Math.min(99, servings) } : m)) });
  },
  toggleTicked: (id: string) => update({ ticked: toggled(state.ticked, id) }),
  addExtra: (name: string) => update({ extras: [...new Set([...state.extras, name.trim().slice(0, 60)])].filter(Boolean) }),
  removeExtra: (name: string) => update({ extras: state.extras.filter((x) => x !== name) }),
  clearList: () => update({ menu: [], ticked: [], extras: [] }),

  setNote: (id: string, note: string) => {
    const notes = { ...state.notes };
    if (note.trim()) notes[id] = note.slice(0, 2000);
    else delete notes[id];
    update({ notes });
  },
  saveRecipe: (recipe: Recipe) => update({ custom: [...state.custom.filter((r) => r.id !== recipe.id), recipe] }),
  deleteRecipe: (id: string) =>
    update({ custom: state.custom.filter((r) => r.id !== id), favourites: state.favourites.filter((x) => x !== id), menu: state.menu.filter((m) => m.id !== id) }),

  set: (patch: Partial<Settings>) => update({ settings: { ...state.settings, ...patch } }),

  exportData: (): string => JSON.stringify(state, null, 2),
  /** Replaces everything with a backup, but keeps the age answer. */
  importData: (raw: string): boolean => {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null || !('version' in parsed)) return false;
      const next = sanitize(parsed);
      update({ ...next, settings: { ...next.settings, show: state.settings.show } });
      return true;
    } catch {
      return false;
    }
  },
  eraseAll: () => update(structuredClone(EMPTY)),
};
