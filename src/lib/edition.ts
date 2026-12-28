// ============================================================================
// EDITIONS
// The same code builds two apps:
//   Cosmic Cocktails   every drink, with an age question
//   Cosmic Zero       alcohol-free drinks only, for everyone, at …/zero/
//
// `vite build --mode zero` makes the second one. Files that hold alcoholic recipes
// test __ZERO_EDITION__ directly, so that build leaves them out completely.
// ============================================================================
export const ZERO_EDITION = __ZERO_EDITION__;
export const APP_NAME = ZERO_EDITION ? 'Cosmic Zero' : 'Cosmic Cocktails';

/** Public address of the web app, used in shared links. */
export const WEB_URL = 'https://keysersoze22.github.io/smart-bar-mixology/';
export const HOME_URL = ZERO_EDITION ? `${WEB_URL}zero/` : WEB_URL;
