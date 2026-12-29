# Notes for coding agents

## Working rules
- Develop and check locally. **Never** push, open a pull request or start a remote run unless the user asks for it in that prompt.
- Read only the part of a file you need, and keep command output short.
- Summarize changes in chat; do not print the code again.
- Do not keep copies or backups of files in the repository. Git has the history.

## Product rules
- **Recipes name the style, never a product**: "coffee liqueur", never a label. Brands appear only as examples ("For example: ..."), from `src/data/brands.ts`: plain names, at most two each, no logos, no praise, never in the name of a drink, and people can turn them off. No venues or trip details anywhere. `tests/unit/brands.test.ts` enforces this. `src/data/menuWords.ts` knows more product names, to read menus and labels; `tests/unit/menu.test.ts` proves that none of those reaches the screen.
- One recipe is one normal drink. A test limits it to 2.2 US standard drinks.
- Never encourage heavy drinking. The app stores reject it, and so do we.
- The app contacts no other site and collects nothing. The one exception is the phone app, which reads the app's own website to update itself. The content security policy in `vite.config.ts` and a browser test enforce this. That policy does not reach into workers, so every worker starts with `src/lib/stayHere.js`. `SECURITY.md` lists what is protected and how: keep it true when something new comes in from outside.
- Cosmic Zero (`…/zero/`) is for all ages: no alcoholic recipes, no link to the other app, no way to switch alcohol on. Browser tests enforce this.
- The app never guesses a price. Costs come only from what the person typed, and name what is missing.
- Amounts guessed from a menu are always called a guess, never the bar's recipe. Amounts printed in a recipe are kept as they are. Photos and PDFs are read on the device and never saved or sent.
- Removing something offers Undo (`undoPoint`) instead of asking first. Only "Erase everything" asks.
- All movement sits inside `prefers-reduced-motion: no-preference`. Nothing may depend on an animation finishing.
- Screen text is US English, plain and short. No emoji.
- Other languages: text stays in English in the source, and `src/languages/<code>.json` holds the translation with the English as the key. `src/languages/jsx-runtime.ts` puts it on the screen, so screens never call a translate function; only text that is drawn or sent does (`t()` in `src/lib/language.ts`). After changing or adding text run `node scripts/collect-text.mjs --list es` and translate what it prints; a unit test fails while something is missing. Parts that change are `{0}`, `{1}`. English is always the default. Mark what a person typed with `translate="no"` where it could be mistaken for app text.
- A new language: a file in `src/languages`, one line each in `LANGUAGES`, `FILES` and `AND` (`src/lib/language.ts`), its small words in `SMALL` (`src/lib/search.ts`), and its code in `scripts/check-size.mjs` and `scripts/collect-text.mjs`.

## Where things are
| To change | Edit |
| --- | --- |
| The name of the app | `src/lib/edition.ts`, `src/App.tsx` (the wordmark), `index.html`, both `manifest.webmanifest`, `public/privacy.html`, `capacitor.config.ts`, `strings.xml`, `Info.plist`, `vite.config.ts` (the page head of the zero edition). Leave the old name in the storage keys, the app ID, the cache names, `smartbar://` and the website address: saved data and updates depend on them |
| A recipe | `src/data/recipes/<base>.ts`; the `pour` format is explained in `src/data/pour.ts` |
| An ingredient, its swaps or strength | `src/data/ingredients.ts` |
| Method wording | `src/lib/steps.ts` (steps are generated, not typed per recipe). `src/components/MixMode.tsx` shows them one at a time |
| Your taste | `src/lib/liking.ts` learns from ratings; `tests/unit/liking.test.ts` measures it with made-up people |
| Low or used up | `src/components/Stock.tsx`, saved as `low` and `out` |
| Bar tips | `src/data/tips.ts`: tips for named drinks first, then those that fit by ice, method and ingredients. `src/lib/barTips.ts` chooses |
| Tabs | `TABS` in `src/App.tsx`, five at most. `src/components/Halves.tsx` joins the screens that share one |
| Themes | `src/looks/`: Pixel paints its own drinks in `pixel.tsx`, Neon Noir is styles only. `src/lib/look.ts` fetches one when it is chosen. A new one needs an entry in `LOOKS` (`src/state/saved.ts`), one in `look.ts`, a small picture in `.looks` (`app.css`), and a line in `tests/unit/contrast.test.ts` |
| Text size, stars, less animation | `src/lib/look.ts`. Use rem for text, and `prefersLessMotion()` before animating from a script |
| Drinks left out in Settings | `src/lib/leaveOut.ts`, applied by `useDrinks()` |
| Calories | `src/lib/energy.ts` holds the figures, `src/components/Counter.tsx` the counter |
| The gold frame of the classics | `src/data/originals.ts` |
| Guides in Learn | `src/data/guides.ts`: text, plus timers, drinks to try and what an entry makes. Mark entries about alcohol `adults` |
| Strength, dilution or balance | `src/lib/strength.ts` |
| Where a drink came from | `src/data/stories.ts`: own words, a source for every fact, people and cities but no bars or brands |
| The home page | `src/lib/widgets.ts` says which widgets exist and picks the drink of the day, `src/state/home.ts` fills them, `src/screens/Home.tsx` draws them, `src/screens/HomeEditor.tsx` arranges them. `src/screens/Drinks.tsx` holds the search box around it, and the list of all drinks |
| The index from A to Z | `src/components/DrinkIndex.tsx` |
| Two drinks may not share a name | `src/lib/names.ts`, applied in `src/state/store.ts` whenever a recipe is saved, loaded or restored |
| Card depth | "Depth" tokens at the top of `src/styles/app.css`; `src/lib/tilt.ts` follows the mouse |
| Versions of a drink | `src/lib/versions.ts` decides which card lists show, `src/components/Versions.tsx` shows the stack. Lists use `useDrinks()` (one card per drink), look-ups by id use `useRecipes()` (every version) |
| Random drinks | `src/lib/random.ts` picks, `src/components/Dice.tsx` holds the button and the history, `src/components/Deck.tsx` the swiping |
| Constellations in "Your sky" | `src/data/constellations.ts` |
| The share pictures | `src/lib/card.ts` |
| Planning a party | `src/lib/host.ts` picks the drinks, shares them out and sorts the work; `src/screens/PartyPage.tsx` shows it. The plan is the shopping list (`menu`), never a second copy |
| What the shelf shows first | `fold()` in `src/screens/MyBar.tsx`: the things in the most drinks, what is owned, and what was just tapped |
| Choosing an ingredient | `src/components/IngredientPicker.tsx`; `src/components/products.ts` understands product names |
| Party menu: what is in the code | `src/lib/party.ts`. Old codes may be printed, so new versions must still read them |
| Allergens on the guests' menu | `src/data/allergens.ts` |
| Cost per drink | `src/lib/cost.ts`, `src/components/Cost.tsx` |
| Reading a menu: photo to text | `src/lib/page.ts` cleans the photo (in `src/lib/page.worker.ts`), `src/lib/reader.ts` reads it, `src/lib/columns.ts` puts the lines in order, `src/lib/mend.ts` repairs common mistakes. The reader's files are added to the build by `textReader()` in `vite.config.ts` |
| Reading a menu: PDFs | `src/lib/pdf.ts`. Pages with text are read as text, scanned pages as photos |
| Reading a menu: a second photo | `src/lib/merge.ts` joins two readings and decides which drinks to ask about |
| Reading a menu: text to drinks | `src/lib/menuText.ts`, with its words in `src/data/menuWords.ts` |
| Own ingredients | `OwnItem` in `src/data/types.ts`, looked up by `ingredient()` like any other; names in `src/lib/items.ts`, the sheet in `src/components/ItemSheet.tsx`. Rules about an ingredient ask `kindOf(id)`, not the id |
| Reading a printed recipe | `src/lib/recipeText.ts` takes lines with amounts apart. If a page has any, it is not read as a menu |
| Bottles from a photo | `src/lib/photoText.ts` finds and reads the print with two networks (`models/README.md`), `photoText.worker.ts` runs them, `readBottles()` in `src/lib/reader.ts` starts them, `src/lib/bottles.ts` turns words into ingredients, `src/components/BottleScan.tsx` lets the person check. Names on labels are in `src/data/menuWords.ts` |
| Guessing the amounts | `src/lib/guess.ts`. A test measures it against our own recipes; do not lower its limits |
| Cosmic Zero | `src/lib/edition.ts`, `public-zero/`, and `--mode zero` in `vite.config.ts` |
| Updates of the phone app | `src/lib/updates.ts` holds the rules, `src/lib/phoneUpdates.ts` the phone's side. `update.json`, made by `vite.config.ts`, lists the files. A merge to `main` reaches every phone, so raise the version only for something people should get. If the web files start to use a phone feature that older installed apps lack, raise `needs` in `shell.json` |
| App icon shortcuts | `src/lib/shortcuts.ts`, plus `shortcuts.xml` and `Info.plist`; a test keeps them equal |
| Drink pictures | `src/components/DrinkArt.tsx`; the shapes of glasses are in `src/data/shapes.ts` |
| Colors and layout | `src/styles/app.css` (tokens are at the top) |
| Animation | Section 9 of `src/styles/app.css`, and `src/lib/motion.ts` for screen changes |
| Search words and typing mistakes | `src/lib/search.ts` |
| Anything that differs between web and phone | `src/lib/device.ts` |
| Saved data | `src/state/saved.ts`; validate every new field in `sanitize()` |

## Before you say it is done
1. `npm run check`
2. `npm run build`, then `npm run size` and `npm run e2e`
3. Look at the screen you changed, on a phone width, in dark (the default) and light.

Notes for native work: `ios/` and `android/` are generated once and then edited, so do not delete and re-add them. On Windows, `cap sync ios` needs Developer Mode for symbolic links; the build server and a Mac do not.
