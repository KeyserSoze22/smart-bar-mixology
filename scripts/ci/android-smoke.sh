#!/usr/bin/env bash
# ============================================================================
# ANDROID SMOKE TEST (runs on the build server, not on a developer's computer)
#
#   bash scripts/ci/android-smoke.sh path/to/app.apk
#
# Starts an emulator, installs the app, opens it, and waits for the first screen.
# Fails if the app crashes or draws nothing. Saves screenshots in smoke/.
# ============================================================================
set -euo pipefail
APK="$1"
mkdir -p smoke
TOOLS="$ANDROID_HOME/cmdline-tools/latest/bin"
ADB="$ANDROID_HOME/platform-tools/adb"
IMAGE="system-images;android-36;google_apis;x86_64"
# avdmanager and the emulator look in different places unless both are told.
export ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$ANDROID_AVD_HOME"

# --- Emulator: the runner needs permission to use hardware acceleration
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules >/dev/null
sudo udevadm control --reload-rules && sudo udevadm trigger --name-match=kvm
(yes || true) | "$TOOLS/sdkmanager" --install "$IMAGE" emulator platform-tools >/dev/null
echo no | "$TOOLS/avdmanager" create avd --force --name smoke --package "$IMAGE" --device pixel_7
"$ANDROID_HOME/emulator/emulator" -avd smoke -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >smoke/emulator.log 2>&1 &
EMULATOR=$!
for _ in $(seq 150); do
  kill -0 "$EMULATOR" 2>/dev/null || { echo "The emulator stopped"; cat smoke/emulator.log; exit 1; }
  [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break
  sleep 2
done

# --- App: install, open, and wait up to 90 seconds for words on the screen
"$ADB" install -r "$APK"
"$ADB" logcat -c
"$ADB" shell am start -W -n "$APP_ID/.MainActivity"
SEEN=no
for _ in $(seq 18); do
  sleep 5
  "$ADB" shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || continue
  "$ADB" shell cat /sdcard/ui.xml > smoke/ui.xml
  if grep -q "Are you old enough" smoke/ui.xml; then SEEN=yes; break; fi
done
"$ADB" exec-out screencap -p > smoke/android-1-welcome.png
"$ADB" logcat -d > smoke/logcat.txt
if grep -E "FATAL EXCEPTION|Uncaught" smoke/logcat.txt; then echo "The app reported an error"; exit 1; fi
[ "$SEEN" = yes ] || { echo "The first screen did not appear"; exit 1; }

# --- Use it: answer the question, and check that the drinks list opens
tap_text() {
  local box
  box=$(grep -oE "text=\"$1\"[^>]*bounds=\"\[[0-9,]+\]\[[0-9,]+\]\"" smoke/ui.xml | head -1 | grep -oE '[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+')
  [ -n "$box" ] || { echo "Could not find $1"; return 1; }
  IFS=', ' read -r x1 y1 x2 y2 <<< "$(echo "$box" | tr -c '0-9\n' ' ' | tr -s ' ')"
  "$ADB" shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
}
tap_text "Yes, show all drinks"
sleep 6
"$ADB" exec-out screencap -p > smoke/android-2-drinks.png
"$ADB" shell uiautomator dump /sdcard/ui.xml >/dev/null
"$ADB" shell cat /sdcard/ui.xml > smoke/ui.xml
grep -q "Drink of the day" smoke/ui.xml || { echo "The drinks list did not open"; exit 1; }

# --- The answer must survive closing the app
"$ADB" shell am force-stop "$APP_ID"
"$ADB" shell am start -W -n "$APP_ID/.MainActivity" >/dev/null
sleep 8
"$ADB" shell uiautomator dump /sdcard/ui.xml >/dev/null
"$ADB" shell cat /sdcard/ui.xml > smoke/ui.xml
grep -q "Drink of the day" smoke/ui.xml || { echo "Saved data was lost"; exit 1; }
echo "Android app works"
