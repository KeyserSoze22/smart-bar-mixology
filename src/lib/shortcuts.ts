// ============================================================================
// APP ICON SHORTCUTS
// Holding the app's icon offers a few screens to jump to. The phone passes the
// choice as an address such as smartbar://list.
//
// Any other app can send such an address too, so only these exact ones work.
// The same three are listed in shortcuts.xml (Android) and Info.plist (iPhone).
// ============================================================================
export const SHORTCUTS = ['random', 'bar', 'list'] as const;

/** The screen a shortcut opens, or null for anything not on the list. */
export function shortcutScreen(url: string): string | null {
  const name = /^smartbar:\/\/([a-z]+)\/?$/.exec(url)?.[1];
  return SHORTCUTS.find((s) => s === name) ?? null;
}
