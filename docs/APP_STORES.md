# Publishing to the app stores

The app is ready to build for both stores. What is left needs your accounts, your identity and your signing keys, so only you can do it. Rules and prices below were read in December 2026; check them again before you submit.

## Decide first
1. **Name.** An iPhone app called exactly "Cosmic Cocktails" has been in the App Store since February 2024 ([listing](https://apps.apple.com/us/app/cosmic-cocktails/id6476014466)), and it is also a cocktail recipe app. Apple does not accept the same name twice, so this one needs another name, or its owner's agreement, before the upload. Two books carry the title as well. For any name, search the [USPTO database](https://tmsearch.uspto.gov/) and both stores.
2. **App ID.** `io.github.keysersoze22.smartbarmixology` can never change after the first upload. If you own a domain, use it instead: change `appId` in `capacitor.config.ts`, the ID in `ios/App/App.xcodeproj` and `android/app/build.gradle`, and the Android package folder and strings.
3. **Developer name.** Personal accounts show your legal name in the stores.

## Accounts
| | Apple App Store | Google Play |
| --- | --- | --- |
| Cost | $99 a year | $25 once |
| Computer | A Mac with Xcode, or a cloud Mac service | Any |
| Extra step | None | A new personal account must run a closed test with 12 testers for 14 days in a row |

Google is the easier first step. Start gathering the 12 testers early.

## Install without a store
### Android
The APK on the [Releases page](https://github.com/KeyserSoze22/smart-bar-mixology/releases) installs on any phone with Android 8 or newer. Until you add your own key it is signed with a throwaway test key that changes with every build. Android then refuses to update over the old copy: save a backup in Settings, uninstall, install the new one, and restore.

From version 5.6 this is rarely needed, because the app updates itself. It compares its files with `update.json` on the website, fetches the ones that changed, checks their fingerprints, and opens them at the next start. Only a change to the native part, such as a new plugin, icon or permission, needs a new APK. The app then says so.

To fix that for good, make the upload key described below, then store it for the build server:
```
base64 -w0 android/upload.jks | gh secret set ANDROID_KEYSTORE
gh secret set ANDROID_KEYSTORE_PASSWORD
```
Use the same password for the key and the keystore. From then on every build has the same signature and updates in place. Pull requests never get the key.

### Install the iPhone file yourself
Apple only lets signed apps run, and signing needs your Apple ID, so nobody can prepare a file that just opens. There are three ways:
1. **Add to Home Screen** from Safari. Free, lasts, and works offline. Best for most people.
2. **Your own Apple ID, free.** With a Mac, open the project in Xcode, choose your personal team and press Run. The app stops after 7 days and must be installed again.
3. **Apple Developer Program, $99 a year.** TestFlight installs it on up to 10,000 phones, and it is the same path as the App Store.

The unsigned `.ipa` on the Releases page is for people who already use a signing tool.

## Every release
1. Raise `version` in `package.json`. Stores refuse a build number they have seen, and it is made from the version.
2. `npm run check`, `npm run build`, `npm run e2e`
3. `npm run native:sync`. **For a store**, set `STORE_BUILD=1` first (PowerShell: `$env:STORE_BUILD = '1'`). It leaves self-updating out, because a store app should be updated by its store. Apple in particular limits apps that download code.
4. Commit, then push a tag such as `v5.6.0`. The build server tests both apps and puts the files on the Releases page.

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
| Network use | None in a store build. The APK from the Releases page asks the app's own website for a newer version |
| Tracking or ads | None |
| Camera | Only to photograph a drinks menu, when the person taps Take a photo. The picture is read on the device, then dropped. Android asks for no camera permission, because the phone's own camera app takes the picture |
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
**Name:** Cosmic Cocktails

**Subtitle (Apple, 30 characters):** Cocktails from your own shelf

**Short description (Google, 80 characters):** Balanced cocktail and zero-proof recipes for whatever is on your shelf.

**Description:**

> Tick the bottles you own and see what you can make tonight.
>
> 204 recipes, from the classics to 40 zero-proof drinks, each with its ratio, method and the reason it works. Ingredients are described by style, never by brand, so any bottle will do.
>
> • See what you can make now, and which bottle to buy next
> • Switch between ounces, milliliters and centiliters
> • Scale up to a pitcher, with the right amount of water
> • Photograph a drinks menu, or open its PDF, and get a best guess at each recipe
> • Mix one step at a time, with timers and tips from behind the bar
> • Build your own drink in the ratio lab and watch the balance change
> • Turn a menu into one shopping list
> • Learn the ratios, techniques and syrups behind good drinks
>
> No account, no ads, no tracking. Everything works offline and stays on your phone.
>
> For adults of legal drinking age. Please drink responsibly.

**Keywords (Apple, 100 characters):** `cocktail,recipes,bartender,drinks,mocktail,home bar,ratio,batch,shopping list,zero proof,spirits`

**Pictures:** run `npm run build` and `npm run store:screenshots`, then upload from `store/screenshots/`. The Google icon and banner are in `store/`.
