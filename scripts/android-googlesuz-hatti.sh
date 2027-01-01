#!/usr/bin/env bash
# Google hizmeti OLMAYAN telefon denemesi (Huawei vb.): AOSP imajinda (`target: default`)
# 1) kurulumda konum bulma, 2) arka planda sehir degisimi, 3) camiye giris ve cikis.
# android-ekran-goruntuleri.yml `tur: googlesuz` cagirir. Kanit: kareler-ozellik/googlesuz/.
set -euo pipefail

PAKET=$(node -e "console.log(require('./app.json').expo.android.package)")
CIKIS="kareler-ozellik/googlesuz"
mkdir -p "$CIKIS"
adb wait-for-device
bash scripts/emulator-hazir-bekle.sh
adb root >/dev/null 2>&1 || true
adb wait-for-device
adb reverse tcp:8081 tcp:8081
olmali() { if eval "$2"; then echo "GECTI: $1"; else echo "DUSTU: $1"; fi | tee -a "$CIKIS/sonuc.txt"; }
kare() { adb exec-out screencap -p > "$CIKIS/$1.png" || true; }
git_konum() { adb emu geo fix "$2" "$1"; }
ac() { adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1 >/dev/null; }

olmali "telefonda Google hizmeti yok" '! adb shell pm list packages | grep -q "com.google.android.gms$"'
adb install -r "$(find android -name '*.apk' -path '*debug*' | head -1)"
adb shell settings put global hide_error_dialogs 1 || true
adb shell cmd location set-location-enabled true || true
# Sistem bolge izlemesi arka planda yarim saatte bir bakar; deneme beklemesin.
adb shell settings put global location_background_throttle_proximity_alert_interval_ms 10000

# --- 1) Kurulum
git_konum 41.0082 28.9784
"$HOME/.maestro/bin/maestro" test scripts/maestro/googlesuz/01-kurulum.yaml || true
find "$HOME/.maestro/tests" -name '1-kurulum-konum.png' -exec cp {} "$CIKIS/" \; || true
olmali "kurulumda konum bulundu" '[ -f "$CIKIS/1-kurulum-konum.png" ]'
kare 1-kurulum-son

# --- 2) Sehir degisimi (uygulama arka planda)
for izin in POST_NOTIFICATIONS ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION ACCESS_BACKGROUND_LOCATION; do
  adb shell pm grant "$PAKET" "android.permission.$izin" || true
done
adb shell cmd notification allow_dnd "$PAKET" || true
depo_cek() {
  rm -f /tmp/RKStorage*
  for ek in "" -wal; do adb exec-out run-as "$PAKET" cat "databases/RKStorage$ek" > "/tmp/RKStorage$ek" 2>/dev/null || true; done
}
adb shell am force-stop "$PAKET"
depo_cek
node scripts/android-tohumla.js /tmp/RKStorage --varyant sehir --tema acik
adb push /tmp/RKStorage /data/local/tmp/RKStorage >/dev/null
adb shell run-as "$PAKET" rm -f databases/RKStorage-journal databases/RKStorage-wal databases/RKStorage-shm
adb shell run-as "$PAKET" cp /data/local/tmp/RKStorage databases/RKStorage
# Kocatepe Camii yakini; vakit kapisi kapali ki deneme saate bagli olmasin.
node -e 'const t=require("./scripts/ozellik-tohum-verisi.js");const a={...t.camideyimNativeAyarlari(),vakitKapisi:false,beklemeDk:2,acilisBicimi:"otomatik"};console.log("<map><string name=\"ayarlar\">"+JSON.stringify(a).replace(/"/g,"&quot;")+"</string></map>")' > /tmp/cami.xml
adb push /tmp/cami.xml /data/local/tmp/cami.xml >/dev/null
adb shell run-as "$PAKET" mkdir -p shared_prefs
adb shell run-as "$PAKET" cp /data/local/tmp/cami.xml shared_prefs/namazakisi_cami.xml
ac; sleep 60
kare 2-istanbul
adb shell input keyevent KEYCODE_HOME
adb shell dumpsys location > "$CIKIS/dumpsys-konum.txt" || true
olmali "sehir takibi sisteme kayitli" 'grep -iE "geofence|proximity" -A8 "$CIKIS/dumpsys-konum.txt" | grep -q "$PAKET"'
git_konum 39.9164 32.8606
il_yazili() { depo_cek; node -e 'const {DatabaseSync}=require("node:sqlite");const r=new DatabaseSync("/tmp/RKStorage").prepare("select value from catalystLocalStorage where key=?").get("@namaz_akisi/konum_ayarlari");const k=JSON.parse(r.value);console.log(k.gpsAdres&&k.gpsAdres.il)'; }
for _ in $(seq 1 20); do [ "$(il_yazili || true)" = "Ankara" ] && break; sleep 15; done
olmali "uygulama kapaliyken sehir Ankara oldu" '[ "$(il_yazili)" = "Ankara" ]'
ac; sleep 25; kare 3-ankara
adb shell input keyevent KEYCODE_HOME

# --- 3) Camiye giris ve cikis
gunluk() { adb exec-out run-as "$PAKET" cat shared_prefs/namazakisi_cami_gunluk.xml 2>/dev/null > "$CIKIS/cami-gunluk.xml" || true; cat "$CIKIS/cami-gunluk.xml"; }
adb shell dumpsys alarm | grep -B2 -A6 CAMI_YOKLA | head -30 || true
for _ in $(seq 1 40); do gunluk | grep -q 'camide' && break; sleep 15; done
olmali "camiye giris algilandi" 'gunluk | grep -q camide'
adb shell cmd statusbar expand-notifications || true
sleep 4; kare 4-camide-bildirim
adb shell cmd statusbar collapse || true
git_konum 39.9500 32.8000
for _ in $(seq 1 40); do gunluk | grep -q 'cikis' && break; sleep 15; done
olmali "camiden cikis algilandi" 'gunluk | grep -q cikis'
adb logcat -d -v time | grep -iE "namazakisi|CamiGeofence|CamiIzleyici|GeofencingTask|AndroidRuntime" | tail -300 > "$CIKIS/logcat.txt" || true
cat "$CIKIS/sonuc.txt"
! grep -q "^DUSTU" "$CIKIS/sonuc.txt"
