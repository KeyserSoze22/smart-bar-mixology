# How the recipes were chosen and checked

## Sources
79 recipes were compared with the official list of the [International Bartenders Association](https://iba-world.com/cocktails/all-cocktails/) (IBA), read in December 2026. The rest are long-established drinks, modern recipes in general use, and house recipes built on the ratios below. In the data, `ref` says which: `iba`, `classic`, `modern` or `house`.

The official list is in milliliters. This app uses 1 oz = 30 ml, the usual bar rounding, and rounds to a quarter ounce. Where a recipe differs on purpose, "Why it works" on that recipe says so.

Only the amounts were compared. All descriptions and instructions here were written for this app.

## Ratios
| Family | Ratio | Example |
| --- | --- | --- |
| Sour | 2 spirit : ¾ sour : ¾ sweet | Daiquiri |
| Daisy | 2 spirit : ¾ sour : ¾ liqueur | Margarita |
| Collins | 2 spirit : 1 sour : ¾ sweet, topped with soda | Tom Collins |
| Highball | 1 spirit : 2 to 3 mixer | Gin and Tonic |
| Old Fashioned | 2 spirit : ¼ sweet, bitters | Old Fashioned |
| Manhattan | 2 spirit : 1 vermouth, bitters | Manhattan |
| Equal parts | 1 : 1 : 1 | Negroni |
| Martini | 5 spirit : 1 vermouth | Dry Martini |

"One swap away" on a recipe is worked out from these proportions by `src/lib/swaps.ts`: same number of parts, one ingredient different, and nearly the same shares. Teaching drinks as families that share a ratio is an old idea. Michael Ruhlman's *The Book of Cocktail Ratios* (2023) is a good book about it. Nothing here is copied from it, and none of the ratios above should be read as his.

## Drinks without alcohol
Each one replaces what alcohol would bring: bite (ginger, chili, vinegar), grip (tea, hibiscus, pomegranate), bitterness (tonic, grapefruit, coffee) or body (egg white, purée, cream). A test checks that every ingredient is 0% alcohol, so there are no bitters, extracts or kombucha.

Most are house recipes, worked out from the ratios above and typical sugar and acid values. They were calculated, not tasted by a panel. If one needs changing, please open an issue.

**Allergens** on the party menu come from `src/data/allergens.ts`. They cover egg, milk, nuts, coconut, fish and gluten, and only where the style of ingredient normally contains them. A brand can differ, so the menu tells guests to ask.

## Stories
The histories in `src/data/stories.ts` were written for this app and checked in December 2026 against Wikipedia, Difford's Guide, Punch, Imbibe and VinePair. Cocktail history is full of legends, so a story says "usually credited to" or "is said to" where the evidence is thin. Corrections are welcome; please bring a source.

## Numbers in the app are estimates
- **Strength** uses a typical strength for each style. Your bottle may differ; the label is right.
- **Water from ice** uses a formula for stirred and shaken drinks credited to bar scientist Dave Arnold. We could not check the formula against his original text. Its results fall in or close to the finished strengths he publishes.
- **Balance** compares sugar with acid, using typical values. It ignores bitterness, bubbles and temperature, so taste first.
- **Cost** uses only the prices you type. Garnishes, optional parts, sugar, salt and simple syrup are left out, and so is what you spill.
- **Standard drinks** use 14 g of alcohol for the US, 10 g for Australia and 8 g for a UK unit.

Do not use the numbers to decide whether you can drive. If you have been drinking, don't.

## Guesses from a menu
A menu names the ingredients but rarely the amounts, so the app works them out (`src/lib/guess.ts`):

1. If the ingredients or the name match a recipe here, it uses that recipe.
2. If one ingredient differs, it swaps that one and keeps the amounts.
3. Otherwise it picks the family (sour, highball, stirred and so on), pours the usual amounts, and adjusts the sugar until a sour balances. If a menu names something sour but nothing sweet, it adds simple syrup and says so.

To measure this, we hid the amounts of our own 204 recipes and guessed them from the ingredients. Three out of four guesses were within ¼ oz of the real amount, and almost nine out of ten within ½ oz. Real bars vary more than our recipes do, so expect less from a real menu. Homemade syrups, infusions and anything the app does not know are listed as "not counted".

Reading was tested on printed-style menus made for the tests, including tilted, shadowed, blurred and two-column ones. Handwriting and decorative lettering often fail; the text can be corrected by hand.

## What changed from version 4
- Large vessels with about 5 oz of spirit became single drinks of a normal size.
- Branded, venue and trademarked drink names became generic ones, and near-duplicates were merged.
- Prices were removed. They were fixed numbers typed into the code. Since 5.2 you can type in what you paid.

The old version is kept under the Git tag `v4.4-legacy`.

## Adding a recipe
Add an entry in `src/data/recipes/`, then run `npm run check`. The tests check ingredients, balance, strength, glass size, spelling and brand names.
