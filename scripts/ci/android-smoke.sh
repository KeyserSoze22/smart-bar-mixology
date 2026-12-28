#!/usr/bin/env bash
# ============================================================================
# ANDROID SMOKE TEST (runs on the build server, not on a developer's computer)
#
#   bash scripts/ci/android-smoke.sh path/to/app.apk
#
# Starts an emulator, installs the app, opens it, and waits for the first screen. Then
# answers the age question, reopens the app, opens it from an icon shortcut, and has a
# copy of the app read a picture of a menu and open the camera, and another copy update itself.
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

# A phone that has just started is busy for minutes, and then apps "stop responding". So
# wait until it has calmed down: less work waiting than it has processors.
CORES=$("$ADB" shell nproc | tr -d '\r')
for _ in $(seq 60); do
  LOAD=$("$ADB" shell cat /proc/loadavg 2>/dev/null | cut -d. -f1 | tr -d '\r')
  [ "${LOAD:-99}" -lt "${CORES:-2}" ] && break
  sleep 3
done
echo "The emulator is ready, load ${LOAD:-unknown} on ${CORES:-?} processors"

# --- Helpers
# Says what was on the screen and what the app itself complained about, so the log explains it.
fail() {
  echo "FAILED: $1"
  "$ADB" logcat -d > smoke/logcat.txt
  "$ADB" exec-out screencap -p > smoke/android-failed.png
  echo "On the screen:"; grep -oE 'text="[^"]+"' smoke/ui.xml | head -20 || true
  echo "From the app:"; grep -E "Capacitor/Console|FATAL|chromium" smoke/logcat.txt | tail -15 || true
  exit 1
}
# Reads the screen until the words appear. The emulator is slow, and a screen that
# is still loading reads as empty, so a fixed wait would give false alarms.
wait_for() {
  for _ in $(seq "${2:-30}"); do
    # The dump can report success without writing its file while the screen is still
    # moving, so an old file is removed first and a missing one means "try again".
    "$ADB" shell rm -f /sdcard/ui.xml
    "$ADB" shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true
    if "$ADB" shell cat /sdcard/ui.xml > smoke/ui.xml 2>/dev/null && grep -q "$1" smoke/ui.xml; then return 0; fi
    # Android asks this when it is short of time, mostly about its own home screen.
    if grep -q "responding" smoke/ui.xml 2>/dev/null && grep -q 'text="Wait"' smoke/ui.xml; then echo "Android was slow, and got more time"; tap_text "Wait"; fi
    sleep 2
  done
  fail "\"$1\" did not appear"
}
tap_text() {
  local box
  box=$(grep -oE "text=\"$1\"[^>]*bounds=\"\[[0-9,]+\]\[[0-9,]+\]\"" smoke/ui.xml | head -1 | grep -oE '[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+') || fail "no \"$1\" to tap"
  IFS=' ' read -r x1 y1 x2 y2 <<< "$(echo "$box" | tr -cs '0-9\n' ' ')"
  "$ADB" shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
}
photo() { sleep 3; "$ADB" exec-out screencap -p > "smoke/$1.png"; }

# --- Install and open
"$ADB" install -r "$APK"
"$ADB" logcat -c
"$ADB" shell am start -W -n "$APP_ID/.MainActivity"
wait_for "Are you old enough"
photo android-1-welcome

# --- Answer the question: the drinks list must open
tap_text "Yes, show all drinks"
wait_for "Drink of the day"
photo android-2-drinks

# --- Close the app completely: the answer must still be there
"$ADB" shell am force-stop "$APP_ID"
"$ADB" shell am start -W -n "$APP_ID/.MainActivity" >/dev/null
wait_for "Drink of the day"
photo android-3-reopened

# --- Icon shortcuts: Android must list them, and one must open its own screen from closed
"$ADB" shell dumpsys shortcut > smoke/shortcuts.txt
# Written to a file first: "grep | grep -q" fails at random, because the second one stops
# reading at the first match and the first then reports an error.
grep -A60 "$APP_ID" smoke/shortcuts.txt > smoke/our-shortcuts.txt || fail "the app has no icon shortcuts"
for id in random bar list; do
  grep -q "id=$id," smoke/our-shortcuts.txt || fail "the \"$id\" icon shortcut is missing"
done
"$ADB" shell am force-stop "$APP_ID"
"$ADB" shell am start -W -a android.intent.action.VIEW -d smartbar://list -n "$APP_ID/.MainActivity" >/dev/null
wait_for "Plan some drinks"
photo android-4-shortcut
echo "Icon shortcuts work"

# --- Reading a menu: the text reader must work inside the app, not only in a browser.
# The copy is signed with a key made here and thrown away with the build server.
WORK=$(mktemp -d)
BUILD_TOOLS=$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 | sort -V | tail -1)
keytool -genkeypair -keystore "$WORK/check.jks" -storepass throwaway -alias check -keyalg RSA -validity 2 -dname CN=check 2>/dev/null
open_app() { "$ADB" shell am force-stop "$APP_ID"; "$ADB" shell am start -W -n "$APP_ID/.MainActivity" >/dev/null; }
# Installs a copy of the app that one of the scripts here has changed, and opens it.
open_copy() {
  rm -rf "$WORK/files" "$WORK/check.apk"
  cp "$APK" "$WORK/changed.apk"
  unzip -q "$APK" 'assets/public/*' -d "$WORK/files"
  node "$1" "$WORK/files/assets/public"
  (cd "$WORK/files" && zip -qr "$WORK/changed.apk" assets)
  "$BUILD_TOOLS/zipalign" -p -f 4 "$WORK/changed.apk" "$WORK/check.apk"
  "$BUILD_TOOLS/apksigner" sign --ks "$WORK/check.jks" --ks-pass pass:throwaway "$WORK/check.apk"
  "$ADB" uninstall "$APP_ID" >/dev/null
  "$ADB" install "$WORK/check.apk"
  open_app
}
open_copy scripts/ci/add-reader-check.mjs
wait_for "Both menus read" 60
photo android-5-menu
echo "Reading a photo and a PDF of a menu works"

# --- "Take a photo" must open the camera and not the file picker, which is what happens
# without an error when the app may not share the file the camera has to fill.
tap_text "Start over"
wait_for "Take a photo"
tap_text "Take a photo"
for _ in $(seq 20); do
  sleep 2
  "$ADB" shell dumpsys window > smoke/window.txt
  if grep -qi 'mCurrentFocus.*camera' smoke/window.txt; then CAMERA=yes; break; fi
done
photo android-6-camera
[ "${CAMERA:-}" = yes ] || fail "the camera did not open"
echo "The camera opens"

# --- Updating itself: the copy finds a newer version, opens it at the next start, and keeps it.
open_copy scripts/ci/add-update-check.mjs
wait_for "Update is ready" 60
for start in 1 2; do
  open_app
  wait_for "Updated copy, start $start"
done
photo android-7-updated
echo "The app updates itself"

"$ADB" logcat -d > smoke/logcat.txt
# Only this app's own lines count. Android's services log errors of their own.
PIDS=" $(sed -nE "s/.*Start proc ([0-9]+):$APP_ID\/.*/\1/p" smoke/logcat.txt | tr '\n' ' ')"
[ -n "${PIDS// /}" ] || fail "the log does not show the app starting"
awk -v pids="$PIDS" 'index(pids, " " $3 " ")' smoke/logcat.txt > smoke/app-log.txt
if grep -E "FATAL EXCEPTION|Fatal signal|Uncaught" smoke/app-log.txt; then fail "the app reported an error"; fi
echo "Android app works"
