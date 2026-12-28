// ============================================================================
// WHICH VIEW "MY BAR" SHOWS
// Remembered while the app is open, so a recipe or the shopping list returns you to it.
// ============================================================================
export type BarView = 'drinks' | 'shelf';

let last: BarView = 'drinks';
export const lastBarView = (): BarView => last;
export const rememberBarView = (view: BarView): void => {
  last = view;
};
