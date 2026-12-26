# Smart Bar Mixology

Balanced cocktail recipes for whatever is on your shelf. 170 recipes, 16 zero-proof, no brands, no ads, no account. Works offline.

**Open it: https://keysersoze22.github.io/smart-bar-mixology/**

| Drinks | Recipe | Ratio lab |
| --- | --- | --- |
| ![The list of drinks, each with its own picture and ratio bar](docs/images/drinks.png) | ![A recipe with its ratio, balance and steps](docs/images/recipe.png) | ![Changing the parts of a sour](docs/images/lab.png) |

## What it does

- **Drinks:** search by name or ingredient. Filter by spirit, style, taste, strength, or what suits a crowd.
- **Recipes:** oz, ml or cl; 1 to 24 servings; pitcher instructions with the right amount of water; timers; estimated strength and standard drinks.
- **My bar:** tick what you own to see what you can make now, what works with a swap, and which bottle to buy next.
- **Lab:** start from a classic ratio, change the parts, watch the balance move, and save the result as your own recipe.
- **List:** plan several drinks and get one shopping list, grouped by aisle.
- **Learn:** ratios, techniques, syrups, glasses and how to fix a drink that tastes wrong.

Every ingredient is a style, such as "London dry gin" or "orange liqueur". A test fails if a brand name appears.

## Install it

On the website, choose **Add to Home Screen** (iPhone) or **Install app** (Android, desktop). An Android test build is attached to each [Mobile run](https://github.com/KeyserSoze22/smart-bar-mixology/actions/workflows/mobile.yml). For the stores, see [docs/APP_STORES.md](docs/APP_STORES.md).

## Work on it

Needs Node 24 or newer.

```
npm install
npm run dev          open the app with live reload
npm run check        types, lint and unit tests
npm run build        finished website in dist/
npm run e2e          browser tests of the finished build (run npx playwright install chromium once)
npm run native:sync  copy the app into ios/ and android/
```

A merge to `main` publishes the website after all checks pass.

| Folder | Contents |
| --- | --- |
| `src/data` | Recipes, ingredients, glasses and guides |
| `src/lib` | Strength, balance, matching, batching and shopping math |
| `src/screens`, `src/components` | What you see, including the drink illustrations |
| `src/state` | Saved data, settings and navigation |
| `ios`, `android` | Native app projects (Capacitor) |

How recipes were chosen and checked: [docs/RECIPES.md](docs/RECIPES.md).

## Privacy

Everything you save stays on your device. The app contacts no other site. See the [privacy policy](https://keysersoze22.github.io/smart-bar-mixology/privacy.html).

## License

[MIT](LICENSE). The bundled fonts, Bricolage Grotesque and Hanken Grotesk, use the SIL Open Font License.

Please drink responsibly.
