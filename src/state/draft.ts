// ============================================================================
// RECIPES IN PROGRESS
// Hands a recipe over to the editor, and keeps forms that were left without saving. It
// is apart from the editor, which only loads when it is opened.
// ============================================================================
import type { Recipe } from '../data/types';

/** Handed over from the lab, a menu or another recipe, to be finished in the editor. */
let draft: Partial<Recipe> | null = null;
/** Told the new recipe's address, so the screen a draft came from knows it was saved. */
let whenSaved: ((id: string) => void) | undefined;
/** Forms left without saving, so an accidental Back loses nothing. */
export const unfinished = new Map<string, Partial<Recipe>>();

export const startDraft = (recipe: Partial<Recipe>, onSaved?: (id: string) => void): void => {
  draft = recipe;
  whenSaved = onSaved;
  unfinished.delete('new');
};
export const currentDraft = (): Partial<Recipe> | null => draft;
/** The form was saved as this recipe. */
export const finishDraft = (form: string, id: string): void => {
  if (form === 'new') whenSaved?.(id);
  whenSaved = undefined;
  draft = null;
  unfinished.delete(form);
};
