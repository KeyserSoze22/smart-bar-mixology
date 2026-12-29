# Security

## Report a problem
Open the **Security** tab of this repository and choose **Report a vulnerability**. Only the maintainer can read it. Please do not open a public issue for it. The newest version is the one that gets fixes.

## What is protected, and how
The app has no server, accounts or tracking. What it holds is on the person's own device, so the risks are files, links and updates that come from somewhere else.

| What comes in | What could go wrong | What stops it |
| --- | --- | --- |
| Photos and PDFs | A flaw in a library that opens them | They open in background workers that cannot contact another site, run text as code, or touch saved files (`src/lib/stayHere.js`). On the website the browser enforces it too (`src/sw.template.js`). Very large files are refused |
| Party menu links | Text that does something | `decodeMenu()` in `src/lib/party.ts` keeps only known drinks and plain, short text |
| Backups | Broken or hostile data | `sanitize()` in `src/state/saved.ts` checks every field and limits every size |
| Any text on the screen | It becomes HTML or code | React escapes it, the content security policy (`vite.config.ts`) and Trusted Types (`src/lib/guard.ts`) refuse it, and lint rules reject such code |
| Another website | It shows the app in a hidden frame and steers taps | The app does not start in a frame |
| Links from other phone apps | They open something unexpected | Only three exact addresses work (`src/lib/shortcuts.ts`) |
| Updates of the phone app | A changed or older version | HTTPS from one fixed address, a fingerprint for every file, never an older version, and a way back if it does not start (`src/lib/updates.ts`) |
| Libraries | A tampered release | Exact versions with fingerprints, no install scripts, signature checks, a week's wait for new releases |
| The build | A changed tool, or code that publishes something else | Tools pinned to exact commits, read-only rights, and a publishing step that runs no other code |

`tests/e2e/security.spec.ts` tries to break the browser's part of this on every change.

## Known limits
- The website and the phone updates are as safe as the GitHub account that publishes them. Two-step sign-in matters most.
- The Android file on the Releases page is signed with a temporary test key until there is a permanent one.
- Other projects published under the same `github.io` address would share the browser's storage with this app. A domain of its own would end that.

## Check a download
`gh attestation verify cosmic-mixology.apk --repo KeyserSoze22/smart-bar-mixology` shows whether the file was built by this repository. This works from version 5.13.0 on.
