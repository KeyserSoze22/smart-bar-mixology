#!/usr/bin/env bash
# ============================================================================
# IOS SMOKE TEST (runs on the build server)
# Boots an iPhone simulator, installs and opens the app, and fails if it is not
# still running. Then has a copy of the app read a picture of a menu and looks for the
# drink it saved, and has another copy update itself. Saves screenshots in smoke/ for a
# person to look at.
# ============================================================================
set -euo pipefail
mkdir -p smoke

# --- Helpers
# The simulator sometimes stops answering. Every command gets a time limit in seconds,
# because a job that runs out of time is thrown away together with its log.
sim() { local limit=$1; shift; echo "$(date +%T) simctl $1" >&2; perl -e 'alarm shift; exec @ARGV' "$limit" xcrun simctl "$@"; }
fail() {
  echo "FAILED: $1"
  sim 60 io "$DEVICE" screenshot smoke/ios-failed.png || true
  sim 90 spawn "$DEVICE" log show --last 4m --predicate 'process == "App"' > smoke/ios-log.txt || true
  exit 1
}

APP=$(find build/ios/Build/Products -maxdepth 2 -name 'App.app' | head -1)
# The privacy manifest must be inside the finished app, or Apple rejects it.
test -f "$APP/PrivacyInfo.xcprivacy"

# --- Simulator and first start
xcrun simctl list devices available > smoke/devices.txt
DEVICE=$(grep -m1 -E '^ +iPhone' smoke/devices.txt | grep -oE '[0-9A-F-]{36}')
sim 120 boot "$DEVICE" || true
sim 600 bootstatus "$DEVICE" -b || fail "the simulator did not start"
sim 180 install "$DEVICE" "$APP" || fail "the app could not be installed"
PID=$(sim 180 launch "$DEVICE" "$APP_ID" | grep -oE '[0-9]+$') || fail "the app could not be opened"
sleep 15
sim 60 io "$DEVICE" screenshot smoke/ios.png || true
kill -0 "$PID" || fail "the app stopped"
echo "iOS app started"

# --- Reading a menu: the text reader must work inside the app, not only in a browser
CHECK="$(mktemp -d)/App.app"
cp -R "$APP" "$CHECK"
node scripts/ci/add-reader-check.mjs "$CHECK/public"
sim 60 terminate "$DEVICE" "$APP_ID" || true
sim 180 install "$DEVICE" "$CHECK" || fail "the copy could not be installed"
sim 180 launch "$DEVICE" "$APP_ID" || fail "the copy could not be opened"
DATA=$(sim 60 get_app_container "$DEVICE" "$APP_ID" data) || fail "the app has no data folder"
for _ in $(seq 60); do
  sleep 2
  plutil -convert xml1 -o smoke/saved.xml "$DATA/Library/Preferences/$APP_ID.plist" 2>/dev/null || continue
  if grep -q "Smoke Signal" smoke/saved.xml && grep -q "Garden Party" smoke/saved.xml; then READ=yes; break; fi
done
[ "${READ:-}" = yes ] || fail "the app did not read the sample photo and PDF"
sim 60 io "$DEVICE" screenshot smoke/ios-menu.png || true
echo "iOS app reads menus"

# --- Updating itself: the copy finds a newer version, opens it at the next start, and keeps it
rm -rf "$CHECK" && cp -R "$APP" "$CHECK"
node scripts/ci/add-update-check.mjs "$CHECK/public"
sim 60 terminate "$DEVICE" "$APP_ID" || true
sim 60 uninstall "$DEVICE" "$APP_ID" || true
sim 180 install "$DEVICE" "$CHECK" || fail "the second copy could not be installed"
sim 180 launch "$DEVICE" "$APP_ID" || fail "the second copy could not be opened"
DATA=$(sim 60 get_app_container "$DEVICE" "$APP_ID" data) || fail "the second copy has no data folder"
# Waits until the app's saved data contains a text. The phone writes it a moment late.
wait_saved() {
  for _ in $(seq 45); do
    sleep 2
    plutil -convert xml1 -o smoke/saved.xml "$DATA/Library/Preferences/$APP_ID.plist" 2>/dev/null || continue
    if grep -q "$1" smoke/saved.xml; then return 0; fi
  done
  fail "\"$1\" was not saved"
}
wait_saved '99.0.0'
for start in 1 2; do
  sim 60 terminate "$DEVICE" "$APP_ID" || true
  sim 180 launch "$DEVICE" "$APP_ID" || fail "the copy did not open again"
  wait_saved "Updated copy, start $start"
done
sim 60 io "$DEVICE" screenshot smoke/ios-updated.png || true
echo "iOS app updates itself"
