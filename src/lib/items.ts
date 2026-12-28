// ============================================================================
// OWN INGREDIENTS
// The rules for names: one thing, one name. A new ingredient may not have the name of a
// built-in one ("Gin", "limes") or of another one of the person's own.
// ============================================================================
import { INGREDIENTS, ingredient } from '../data/ingredients';
import type { Aisle, OwnItem } from '../data/types';
import { freeName, plainThing } from './names';

/** Every built-in name, long and short: "London dry gin" and "gin". */
const BUILT_IN = new Map(Object.keys(INGREDIENTS).flatMap((id) => [ingredient(id).name, ingredient(id).say ?? ''].filter(Boolean).map((name) => [plainThing(name), id] as const)));

/** The kind that a name's last word points to: "Rose syrup" is a syrup, "Plum gin" a spirit. */
const LAST = new Map([...BUILT_IN].reverse().map(([name, id]) => [name.split(' ').at(-1)!, ingredient(id).aisle] as const));
export const kindFrom = (name: string): Aisle | undefined => LAST.get(plainThing(name).split(' ').at(-1)!);

/** The ingredient that already has this name. */
export const itemNamed = (name: string, own: readonly OwnItem[], except?: string): string | undefined => {
  const plain = plainThing(name);
  return BUILT_IN.get(plain) ?? own.find((i) => i.id !== except && plainThing(i.name) === plain)?.id;
};

/** A name that nothing else has: "My Gin" if there is a gin. */
export const freeItemName = (name: string, own: readonly OwnItem[], except?: string): string =>
  freeName(name, new Set([...BUILT_IN.keys(), ...own.filter((i) => i.id !== except).map((i) => plainThing(i.name))]), plainThing);

/** Backups may hold twins, also of an ingredient the app got later. They are renamed, never removed. */
export const distinctItems = (items: OwnItem[]): OwnItem[] => items.reduce<OwnItem[]>((done, item) => [...done, { ...item, name: freeItemName(item.name, done) }], []);
