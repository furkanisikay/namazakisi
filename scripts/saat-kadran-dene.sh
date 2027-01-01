#!/usr/bin/env bash
# Hazir kadrani (wear/kadran) GERCEK Wear OS 6 sisteminde dener: uygulama kurulunca sistem
# kadrani ekliyor mu, yuvalar izin istemeden doluyor mu, secicide gorunuyor mu.
# Watch Face Push yalniz Wear OS 6+ (API 36) → kare hattinin Wear OS 5 emulatoru yetmez,
# burada ikinci bir emulator acilir. Cagiran: saat-kare-hatti.sh (yuvarlak), sonda ve en gayret.
# Cikti: kareler-saat/kadran/. Beklenmeyen durum "HATA:" ile yazilir.
set -uo pipefail

PAKET="com.furkanisikay.namazakisi"
KADRAN="$PAKET.watchfacepush.kadran"
CIKIS="kareler-saat/kadran"
IMAJ="system-images;android-36;android-wear-signed;x86_64"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?}}"
ARAC="$SDK/cmdline-tools/latest/bin"
[ -d "$ARAC" ] || ARAC=$(dirname "$(find "$SDK/cmdline-tools" -name sdkmanager | head -1)")
mkdir -p "$CIKIS"
APK=$(find wear/app/build/outputs/apk/debug -name '*.apk' | head -1)

yes | "$ARAC/sdkmanager" --install "$IMAJ" >/dev/null 2>&1
echo no | "$ARAC/avdmanager" create avd --force -n kadran -k "$IMAJ" -d wearos_large_round >/dev/null || { echo "HATA: Wear OS 6 cihazi kurulamadi"; exit 1; }
"$SDK/emulator/emulator" -avd kadran -port 5580 -no-snapshot -no-window -gpu swiftshader_indirect \
  -noaudio -no-boot-anim -camera-back none -timezone Europe/Istanbul >/tmp/kadran-emulator.log 2>&1 &
EMU=$!
export ANDROID_SERIAL=emulator-5580
trap 'adb emu kill >/dev/null 2>&1; kill $EMU 2>/dev/null' EXIT

timeout 600 adb wait-for-device
timeout 600 bash -c 'until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d "\r")" = 1 ]; do sleep 3; done' \
  || { echo "HATA: Wear OS 6 acilmadi"; tail -20 /tmp/kadran-emulator.log; exit 1; }
bash scripts/emulator-hazir-bekle.sh || true
adb shell getprop ro.build.fingerprint
adb shell am broadcast -a com.google.android.clockwork.action.TEST_MODE
adb shell settings put system time_12_24 24
adb shell settings put global hide_error_dialogs 1
adb shell svc power stayon true
adb shell settings put system screen_off_timeout 1800000
sleep 20

kare() { sleep "${2:-3}"; adb exec-out screencap -p > "$CIKIS/$1.png"; echo "kare: $1 ($(stat -c %s "$CIKIS/$1.png") bayt)"; }

adb logcat -c
adb install -r -g "$APK"
adb shell dumpsys package "$PAKET" | grep -i 'PUSH_WATCH_FACES'
for _ in $(seq 1 20); do adb shell pm list packages | grep -q "$KADRAN" && break; sleep 3; done
if adb shell pm list packages | grep -q "$KADRAN"; then
  echo "kadran uygulamayla birlikte kuruldu"
else
  echo "HATA: kadran kendiliginden kurulmadi"
fi
adb logcat -d | grep -iE 'watchface|dwf|marketplace' | tail -60 > "$CIKIS/kurulum.log"

# Imaj imzali, `adb root` yok → cihaz dili Ingilizce kalir; yuvalarin dili uygulamanin dilidir.
adb shell cmd locale set-app-locales "$PAKET" --locales "${TOHUM_DIL:-tr}"

# Telefonun gonderecegi yuk: kadrani secmeden ONCE, yuvalar ilk istekte dolsun.
node scripts/saat/saat-tohum-yuku.js /tmp/saat_veri.xml
adb push /tmp/saat_veri.xml /data/local/tmp/saat_veri.xml
adb shell run-as "$PAKET" mkdir -p shared_prefs
adb shell run-as "$PAKET" cp /data/local/tmp/saat_veri.xml shared_prefs/saat_veri.xml

adb shell input keyevent KEYCODE_HOME
adb shell am broadcast -a com.google.android.wearable.app.DEBUG_SURFACE --es operation set-watchface --es watchFaceId "$KADRAN"
kare 01-kadran 15
adb shell am broadcast -a com.google.android.wearable.app.DEBUG_SURFACE --es operation current-watchface
adb shell settings put global ambient_enabled 1
adb shell svc power stayon false
adb shell input keyevent KEYCODE_SLEEP
kare 02-ambient 6
adb shell input keyevent KEYCODE_WAKEUP
adb shell svc power stayon true
# Kalan sure yuvasina dokununca uygulama acilmali.
sleep 3
adb shell input tap 227 256
kare 03-dokunus 6
adb shell input keyevent KEYCODE_HOME
sleep 3
# Kadrana uzun basinca secici.
adb shell input swipe 227 150 227 150 1500
kare 04-secici 5
adb logcat -d | grep -iE 'complication|watchface' | grep -iE 'permission|denied|safe|error|exception' | tail -40 > "$CIKIS/yuva.log"
cat "$CIKIS/kurulum.log" "$CIKIS/yuva.log"
