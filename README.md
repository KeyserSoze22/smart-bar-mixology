# Cosmic Mixology

Balanced cocktail recipes for whatever is on your shelf. 204 recipes, 40 zero-proof, no ads, no account. Works offline.

**Open it: https://keysersoze22.github.io/smart-bar-mixology/**

**Without alcohol, for all ages: https://keysersoze22.github.io/smart-bar-mixology/zero/**

| Home | Recipe | Read a menu | Party menu | Ratio lab | Your sky |
| --- | --- | --- | --- | --- | --- |
| ![The home page with the drink of the day and four things to do](docs/images/drinks.png) | ![A recipe with its ratio, balance and steps](docs/images/recipe.png) | ![Drinks from a photographed menu, each with guessed amounts](docs/images/scan.png) | ![A code that guests scan to see the menu](docs/images/party.png) | ![Changing the parts of a sour](docs/images/lab.png) | ![Constellations shaped like glasses, one star for each recipe tried](docs/images/sky.png) |

## What it does

- **Home:** the drink of the day from your own bar, what you can make now, your favorites, and ideas by mood or spirit. Every part is a widget you can move, change or remove, and you can add your own.
- **All drinks:** an index from A to Z. Search by name or ingredient, typing mistakes included. Filter by spirit, style, taste, strength, or what suits a crowd. A green tick marks what you can make now.
- **Recipes:** oz, ml or cl; 1 to 24 servings; pitcher instructions with the right amount of water; timers; estimated strength, standard drinks and calories.
- **Stories and swaps:** where 94 of the drinks came from, and which classics are one swapped bottle apart.
- **Start mixing:** one step at a time in large letters, with amounts and timers, while the screen stays on. Swipe from step to step.
- **Make it like a bar:** tips made for each drink, from two glasses for a Sazerac to a fresh bottle of vermouth.
- **Surprise me:** a Random tab with a dice. Swipe any drink left for another, right to go back through your history. No drink returns until you have seen the others.
- **Your own ingredients:** add what is missing, with its strength, and use it on your shelf and in your recipes.
- **Your taste:** rate a few drinks you know, and it points out others you would probably like, on any menu you photograph too. Worked out on your device.
- **Your sky:** each recipe you try lights a star in a constellation. It counts recipes, never drinks.
- **Share:** send a recipe as a picture or as text.
- **My bar:** tick what you own to see what you can make now, what works with a swap, and which bottle to buy next.
- **Ratio lab, in Learn:** start from a classic ratio, change the parts, watch the balance move, and save the result as your own recipe.
- **Your own:** change any drink and keep it as a version next to the original. Swipe to compare them, and choose the main one that lists show. Or start from nothing. Add notes to any drink.
- **Shopping list, in My bar:** plan several drinks and get one shopping list, grouped by aisle. Bottles you marked low or used up are on it too. Ticked items can go straight into your bar.
- **Plan a party:** say how many come, and get drinks that suit your shelf, the shopping, the ice, and what to prepare ahead. Guests scan a code and see your menu on their own phone, with ingredients and common allergens. The menu travels inside the code, so nothing is uploaded.
- **Scan:** photograph a drinks menu, or choose pictures or a PDF, and get a best guess at how to make each drink. If part of it is hard to read, a second photo fills the gaps. Save the drinks one by one or all at once, and edit any of them. Everything is read on your device and nothing is uploaded.
- **Printed recipes:** photograph a recipe card or a page of a book, and it keeps its own amounts, method, glass and garnish.
- **Your bottles:** photograph 3 to 5 bottles at a time, tick what is right, and they are on your shelf. The labels are read on your device.
- **English or Spanish:** choose in Settings. English is the default, and drinks keep their names.
- **Cost:** type what you paid and see what a drink, or the whole party, costs.
- **Cosmic Zero:** the same app with only the 40 alcohol-free drinks and no age question.
- **Learn:** 14 guides with one search: first bottles, techniques with timers, ratios, syrups, how long things keep, hosting a party and more.
- **Leave out:** hide drinks with egg, milk, nuts, coconut, fish or gluten, or above a strength you choose, from lists and random picks.
- **Settings:** three themes (Classic Cosmic, Pixel and Neon Noir), text size, less animation, a plain background, how many drinks a recipe starts with, and more.

Every ingredient is a style, such as "London dry gin" or "orange liqueur". A product or two is given as an example, from one list (`src/data/brands.ts`), and no company pays for that. A test fails if a brand name appears anywhere else. All names belong to their owners.

## Install it

| Phone | How |
| --- | --- |
| iPhone, iPad | Open the website in Safari, tap **Share**, then **Add to Home Screen**. It runs full screen and offline. |
| Android | **[Download the app](https://github.com/KeyserSoze22/smart-bar-mixology/releases/latest/download/cosmic-mixology.apk)**, open the file, and allow the install when asked. From version 5.6 it updates itself. Or open the website in Chrome and choose **Install app**. |
| Computer | Open the website in Chrome or Edge and choose **Install**. |

iPhones have no APK. The iPhone file on the Releases page is unsigned, so it needs an Apple ID and a computer to install: see [docs/APP_STORES.md](docs/APP_STORES.md#install-the-iphone-file-yourself), which also covers publishing.

## Work on it

Needs Node 24 or newer.

```
npm install
npm run dev          open the app with live reload
npm run check        types, lint and unit tests
npm run build        both finished websites, in dist/ and dist/zero/
npm run size         check the download size of that build
npm run e2e          browser tests of the finished build (run npx playwright install chromium once)
npm run native:sync  copy the app into ios/ and android/
```

A merge to `main` publishes the website after all checks pass.

| Folder | Contents |
| --- | --- |
| `src/data` | Recipes, ingredients, glasses and guides |
| `src/lib` | Strength, balance, matching, batching, shopping and cost math, the party menu, and reading menus, recipes and labels |
| `src/screens`, `src/components` | What you see, including the drink illustrations |
| `src/state` | Saved data, settings and navigation |
| `ios`, `android` | Native app projects (Capacitor) |

How recipes were chosen and checked: [docs/RECIPES.md](docs/RECIPES.md).

## Privacy

Everything you save stays on your device. The website contacts no other site. The installed phone app contacts one, this same website, to look for a newer version, and you can turn that off. See the [privacy policy](https://keysersoze22.github.io/smart-bar-mixology/privacy.html).

## License

[MIT](LICENSE). The bundled fonts, Bricolage Grotesque, Hanken Grotesk and Jersey 15, use the SIL Open Font License. Menu photos are read by [Tesseract](https://github.com/tesseract-ocr/tesseract) through [Tesseract.js](https://github.com/naptha/tesseract.js), and PDFs by [PDF.js](https://github.com/mozilla/pdf.js), all under the Apache License 2.0. Bottle labels are read by [PP-OCRv5](models/README.md) networks (Apache License 2.0), run by [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT).

Please drink responsibly.
