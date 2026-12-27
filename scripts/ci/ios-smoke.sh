#!/usr/bin/env bash
# ============================================================================
# IOS SMOKE TEST (runs on the build server)
# Boots an iPhone simulator, installs and opens the app, and fails if it is not
# still running. Then has a copy of the app read a picture of a menu and looks for the
# drink it saved. Saves screenshots in smoke/ for a person to look at.
# ============================================================================
set -euo pipefail
mkdir -p smoke
APP=$(find build/ios/Build/Products -maxdepth 2 -name 'App.app' | head -1)
# The privacy manifest must be inside the finished app, or Apple rejects it.
test -f "$APP/PrivacyInfo.xcprivacy"

DEVICE=$(xcrun simctl list devices available | grep -E '^ +iPhone' | head -1 | grep -oE '[0-9A-F-]{36}')
xcrun simctl boot "$DEVICE" || true
xcrun simctl bootstatus "$DEVICE" -b
xcrun simctl install "$DEVICE" "$APP"
PID=$(xcrun simctl launch "$DEVICE" "$APP_ID" | grep -oE '[0-9]+$')
sleep 15
xcrun simctl io "$DEVICE" screenshot smoke/ios.png
kill -0 "$PID" || { echo "The app stopped"; exit 1; }
echo "iOS app started"

# --- Reading a menu: the text reader must work inside the app, not only in a browser
CHECK="$(mktemp -d)/App.app"
cp -R "$APP" "$CHECK"
node scripts/ci/add-reader-check.mjs "$CHECK/public"
xcrun simctl uninstall "$DEVICE" "$APP_ID"
xcrun simctl install "$DEVICE" "$CHECK"
xcrun simctl launch "$DEVICE" "$APP_ID"
SAVED="$(xcrun simctl get_app_container "$DEVICE" "$APP_ID" data)/Library/Preferences/$APP_ID.plist"
for _ in $(seq 60); do
  sleep 2
  if plutil -convert xml1 -o - "$SAVED" 2>/dev/null | grep -q "Smoke Signal"; then READ=yes; break; fi
done
xcrun simctl io "$DEVICE" screenshot smoke/ios-menu.png
[ "${READ:-}" = yes ] || { echo "The app did not read the sample menu"; exit 1; }
echo "iOS app reads menus"
