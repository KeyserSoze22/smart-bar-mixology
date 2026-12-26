#!/usr/bin/env bash
# ============================================================================
# ANDROID SMOKE TEST (runs on the build server, not on a developer's computer)
# Starts an emulator, installs the debug app, opens it, and fails if the app has
# crashed or drawn nothing. Saves a screenshot in smoke/.
# ============================================================================
set -euo pipefail
mkdir -p smoke
TOOLS="$ANDROID_HOME/cmdline-tools/latest/bin"
IMAGE="system-images;android-36;google_apis;x86_64"

# --- Emulator: the runner needs permission to use hardware acceleration
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules >/dev/null
sudo udevadm control --reload-rules && sudo udevadm trigger --name-match=kvm
(yes || true) | "$TOOLS/sdkmanager" --install "$IMAGE" emulator platform-tools >/dev/null
echo no | "$TOOLS/avdmanager" create avd --force --name smoke --package "$IMAGE" --device pixel_7
"$ANDROID_HOME/emulator/emulator" -avd smoke -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >smoke/emulator.log 2>&1 &
ADB="$ANDROID_HOME/platform-tools/adb"
timeout 300 "$ADB" wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done'

# --- App: install, open, wait for the first screen
"$ADB" install -r android/app/build/outputs/apk/debug/app-debug.apk
"$ADB" logcat -c
"$ADB" shell am start -W -n "$APP_ID/.MainActivity"
sleep 15
"$ADB" exec-out screencap -p > smoke/android.png
"$ADB" logcat -d > smoke/logcat.txt
"$ADB" shell pidof "$APP_ID" || { echo "The app is not running"; exit 1; }
! grep -E "FATAL EXCEPTION|Capacitor/Console.*Uncaught" smoke/logcat.txt

# --- Content: the first-run question must be on screen
"$ADB" shell uiautomator dump /sdcard/ui.xml >/dev/null
"$ADB" shell cat /sdcard/ui.xml > smoke/ui.xml
grep -q "Smart Bar Mixology" smoke/ui.xml || { echo "The first screen did not appear"; exit 1; }
echo "Android app started"
