# Publishing to the app stores

The app is ready to build for both stores. What is left needs your accounts, your identity and your signing keys, so only you can do it. Rules and prices below were read in December 2026; check them again before you submit.

## Decide first
1. **Name.** "Smart Bar Mixology" was not found as an existing cocktail app, but no trademark search was done. Search the [USPTO database](https://tmsearch.uspto.gov/) and both stores.
2. **App ID.** `io.github.keysersoze22.smartbarmixology` can never change after the first upload. If you own a domain, use it instead: change `appId` in `capacitor.config.ts`, the ID in `ios/App/App.xcodeproj` and `android/app/build.gradle`, and the Android package folder and strings.
3. **Developer name.** Personal accounts show your legal name in the stores.

## Accounts
| | Apple App Store | Google Play |
| --- | --- | --- |
| Cost | $99 a year | $25 once |
| Computer | A Mac with Xcode, or a cloud Mac service | Any |
| Extra step | None | A new personal account must run a closed test with 12 testers for 14 days in a row |

Google is the easier first step. Start gathering the 12 testers early.

## Every release
1. Raise `version` in `package.json`. Stores refuse a build number they have seen, and it is made from the version.
2. `npm run check`, `npm run build`, `npm run e2e`
3. `npm run native:sync`

### Android
1. Once only: create an upload key, and keep it and its password in your password manager.
   ```
   keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Put `upload.jks` in `android/`, and create `android/key.properties`. Git ignores both.
   ```
   storeFile=upload.jks
   storePassword=...
   keyAlias=upload
   keyPassword=...
   ```
3. In `android/`, run `gradlew bundleRelease`. Upload `app/build/outputs/bundle/release/app-release.aab` to Play Console and turn on Play App Signing.

### iPhone and iPad
1. On a Mac: `npm ci`, `npm run native:sync`, then `npx cap open ios`.
2. Choose your team under Signing & Capabilities.
3. Product > Archive > Distribute App. Test through TestFlight, then submit.

## Answers for the store forms
| Question | Answer |
| --- | --- |
| Data collected | None |
| Tracking or ads | None |
| Encryption (Apple) | Only what the system provides; already declared in `Info.plist` |
| Alcohol references | Frequent. Expect 18+ on Apple |
| Google content rating | Say yes to alcohol references |
| Target audience (Google) | 18 and over |
| Sign-in needed for review | No |
| Privacy policy | https://keysersoze22.github.io/smart-bar-mixology/privacy.html |
| Support | https://github.com/KeyserSoze22/smart-bar-mixology/issues |
| Category | Food & Drink |

**Why it should pass review.** Apple rejects apps that encourage heavy drinking (rule 1.4.3). This one makes single, normal-size drinks, shows the alcohol in each, asks about age, and has a zero-proof mode. Apple also rejects apps that are only a website (rule 4.2). This one is fully contained in the app, works offline, and uses vibration, sharing and the keep-awake feature. Mention both in the review notes.

## Listing text
**Name:** Smart Bar Mixology

**Subtitle (Apple, 30 characters):** Cocktails from your own shelf

**Short description (Google, 80 characters):** Balanced cocktail and zero-proof recipes for whatever is on your shelf.

**Description:**

> Tick the bottles you own and see what you can make tonight.
>
> 170 recipes, from the classics to 16 zero-proof drinks, each with its ratio, method and the reason it works. Ingredients are described by style, never by brand, so any bottle will do.
>
> • See what you can make now, and which bottle to buy next
> • Switch between ounces, milliliters and centiliters
> • Scale up to a pitcher, with the right amount of water
> • Build your own drink in the ratio lab and watch the balance change
> • Turn a menu into one shopping list
> • Learn the ratios, techniques and syrups behind good drinks
>
> No account, no ads, no tracking. Everything works offline and stays on your phone.
>
> For adults of legal drinking age. Please drink responsibly.

**Keywords (Apple, 100 characters):** `cocktail,recipes,bartender,drinks,mocktail,home bar,ratio,batch,shopping list,zero proof,spirits`

**Pictures:** run `npm run build` and `npm run store:screenshots`, then upload from `store/screenshots/`. The Google icon and banner are in `store/`.
