#!/usr/bin/env bash
# ============================================================================
# IOS SMOKE TEST (runs on the build server)
# Boots an iPhone simulator, installs and opens the app, and fails if it is not
# still running. Saves a screenshot in smoke/ for a person to look at.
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
