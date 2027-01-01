#!/usr/bin/env bash
# Android TV vakit panosunun Play magaza karelerini emulatorde ceker (1920x1080).
# android-ekran-goruntuleri.yml icinden `bash scripts/tv-kare-hatti.sh` ile cagrilir.
#
# Tek bash betigi: emulator-runner `script` girdisinin her satirini ayri `sh` ile
# calistirir (telefon hatti dersi).
#
# DOLASMA: yalniz D-pad tus olaylari. Pano saniyede bir cizildigi icin
# `uiautomator dump` "idle" beklerken bos doner (telefon hattindaki geri sayim
# dersinin aynisi); odak sirasi bilinen ekranlarda tus dizisi yeterli, koordinat gerekmez.
set -euo pipefail

PAKET="com.furkanisikay.namazakisi"
SINIF="$PAKET.tv"
CIKIS="kareler-tv"
mkdir -p "$CIKIS"

APK=$(find tv/app/build/outputs/apk/debug -name '*.apk' | head -1)
[ -z "$APK" ] && { echo "TV debug APK bulunamadi"; exit 1; }

adb wait-for-device
bash scripts/emulator-hazir-bekle.sh
adb shell getprop ro.build.version.release
adb shell wm size
adb shell settings put system time_12_24 24 || true
adb shell settings put global hide_error_dialogs 1 || true
adb shell svc power stayon true || true
# Ilk acilis sehri televizyonun saat diliminden onerir.
adb shell cmd alarm set-timezone Europe/Istanbul || adb shell service call alarm 3 s16 Europe/Istanbul || true
adb shell getprop persist.sys.timezone
adb install -r "$APK"
# TV imajinda kok yok: sistem dili degismediyse uygulamaya ozel dil (Android 13+). Pano
# metinleri kaynak sisteminden (`values-<dil>`) gelir; aksi halde varsayilan Ingilizce cizer.
HEDEF_DIL=$(cat "${RUNNER_TEMP:-/tmp}/kare-hedef-dil" 2>/dev/null || echo tr-TR)
if [ "$(adb shell getprop persist.sys.locale | tr -d '\r')" != "$HEDEF_DIL" ]; then
  adb shell cmd locale set-app-locales "$PAKET" --locales "$HEDEF_DIL" \
    && echo "uygulama dili: $HEDEF_DIL" || echo "UYARI: uygulama dili kurulamadi ($HEDEF_DIL)"
fi

# Sagdan sola dillerde dizilis aynalanir: "ileri" sol tustur.
ILERI=KEYCODE_DPAD_RIGHT
case "$HEDEF_DIL" in ar*|ur*|fa*|ps*|ckb*) ILERI=KEYCODE_DPAD_LEFT ;; esac

# Cihazin saati DEGISTIRILEMEZ (android-tv imaji production build: adb root yok, olculdu). Deneme
# derlemesi `--es an <yerel tarih-saat>` ile panonun saatini kaydirir (PanoActivity.niyetiAl):
# iftar, cuma, bayram gibi anlar bununla cekilir.

kare() {
  local ad="$1"
  sleep "${2:-2}"
  adb exec-out screencap -p > "$CIKIS/$ad.png"
  if [ ! -s "$CIKIS/$ad.png" ]; then
    echo "UYARI: $ad bos cikti"
    rm -f "$CIKIS/$ad.png"
    return 1
  fi
  echo "kare: $CIKIS/$ad.png"
}
tus() { adb shell input keyevent "$1"; sleep "${2:-1}"; }

# --- Tohum: Istanbul secili, izin sorusu gecilmis; $1 = gorunum (GOK|DUNYA|AYET|SADE) ---
EK_AYAR="" # tohuma eklenecek ayar satirlari (shared_prefs XML)
tohumla() {
  adb shell am force-stop "$PAKET"
  printf '%s' "<?xml version='1.0' encoding='utf-8' standalone='yes' ?><map><string name=\"il_plaka\">34</string></map>" > /tmp/namazakisi_tv.xml
  printf '%s' "<?xml version='1.0' encoding='utf-8' standalone='yes' ?><map><string name=\"gorunum\">${1:-GOK}</string><boolean name=\"izin_soruldu\" value=\"true\" />$EK_AYAR</map>" > /tmp/namazakisi_tv_ayar.xml
  adb shell run-as "$PAKET" mkdir -p shared_prefs
  local d
  for d in namazakisi_tv namazakisi_tv_ayar; do
    adb push "/tmp/$d.xml" "/data/local/tmp/$d.xml" >/dev/null
    adb shell run-as "$PAKET" cp "/data/local/tmp/$d.xml" "shared_prefs/$d.xml"
  done
}
# Uygulama one gelmediyse nedenini yazar ve bir kez daha acar.
baslat() {
  adb shell am start -W -n "$PAKET/$SINIF.ui.PanoActivity" "$@" >/dev/null
  sleep 2
  adb shell dumpsys activity activities | grep -i "ResumedActivity" | grep -q "$PAKET" && return 0
  echo "UYARI: uygulama one gelmedi ($*)"
  adb logcat -b crash -d | tail -30 || true
  adb logcat -d -s ActivityManager:I ActivityTaskManager:I | tail -25 || true
  adb shell am start -W -n "$PAKET/$SINIF.ui.PanoActivity" "$@" >/dev/null
}
# Panoyu istenen anda acar: ac <yerel tarih-saat> [gorunum]
ac() {
  tohumla "${2:-GOK}"
  baslat --es an "$1"
  sleep 2
}
# Bir ekrani dogrudan acar (deneme derlemesine ozel `ekran` = PanoActivity.Ekran adi): menu sirasina bagli degil.
ekran() { # ekran <AD> [an] [bekleme]
  tohumla
  baslat --es an "${2:-$IKINDI}" --es ekran "$1"
  sleep "$((${3:-4} > 2 ? ${3:-4} - 2 : 0))"
}
IKINDI=2026-12-29T16:12:00
# Baslaticinin tanitim penceresi uygulamanin onune geciyordu.
adb shell pm disable-user --user 0 com.google.android.tvlauncher || true

# --- Ilk acilis: sehir onerisi (saat diliminden) -> baska sehir -> arama -> onay -> izin sorusu ---
adb shell am start -W -n "$PAKET/$SINIF.ui.PanoActivity" --es an "$IKINDI"
kare 01-ilk-acilis 14 || true
tus "$ILERI" 0.5
tus "$ILERI" 0.5
tus KEYCODE_DPAD_CENTER 3
kare 02-sehir-ara 0 || true
adb shell am force-stop "$PAKET"
adb shell am start -W -n "$PAKET/$SINIF.ui.PanoActivity" --es an "$IKINDI"
sleep 8
tus KEYCODE_DPAD_CENTER 2
kare 03-izin 1 || true

# --- Ana ekran, gorunumler ve anlar ---
ac "$IKINDI"
kare 10-ana-menu 0 || true
tus KEYCODE_BACK
kare 11-ana 1 || true
tus "$ILERI"
kare 12-vakit-gezme 1 || true
ac "$IKINDI" AYET && tus KEYCODE_BACK && { kare 13-gorunum-ayet 1 || true; }
ac "$IKINDI" DUNYA && tus KEYCODE_BACK && { kare 14a-gorunum-dunya-taslak 0 || true; kare 14-gorunum-dunya 40 || true; }
ac 2026-11-24T11:30:00 && { kare 14b-kasim-gun 0 || true; }
ac "$IKINDI" SADE && tus KEYCODE_BACK && { kare 15-gorunum-sade 1 || true; }
ac 2027-02-20T17:30:00 SADE && tus KEYCODE_BACK && { kare 15b-sade-ramazan 1 || true; }
ac 2027-02-20T14:00:00 && { kare 10b-ramazan-menu 1 || true; }
ac 2026-12-29T17:52:00 && { kare 16-vakit-girdi 0 || true; }
# Ezan yalniz vaktin girdigi anda baslar (aksam 17.51): birkac saniye oncesinden acilir.
EK_AYAR='<string name="ezan">CAMI</string>'
ac 2026-12-29T17:50:50 && { kare 16b-ezan-okunuyor 24 || true; kare 16c-ezan-duasi 100 || true; }
EK_AYAR='<string name="ezan">YAZI</string>'
ac 2026-12-30T06:48:50 && { kare 16d-sabah-ezani-yazi 66 || true; }
EK_AYAR=""
ac 2027-02-20T18:30:00 && { kare 17-iftar 0 || true; }
ac 2027-02-20T05:45:00 && { kare 18-sahur 0 || true; }
ac 2027-01-01T12:30:00 && { kare 19-cuma 0 || true; }
ac 2027-03-09T07:15:00 && { kare 20-bayram 0 || true; }
ac 2027-05-16T06:00:00 && { kare 20b-kurban-bayrami 0 || true; }
ac 2027-02-20T20:25:00 && { kare 20c-teravih 0 || true; }
ac 2026-12-30T20:30:00 && { kare 20d-oruc-sorusu 0 || true; }
ac 2027-05-17T14:00:00 && { kare 20e-tesrik-menu 0 || true; }
ac 2026-12-29T23:40:00 && tus KEYCODE_BACK && { kare 21-gece 3 || true; }
ac 2026-12-29T07:10:00 && tus KEYCODE_BACK && { kare 22-sabah 1 || true; }

# Kutup gecesi: gunesin dogmadigi yerde vakit olusmaz, uygulama cokmeden bunu soyler (Tromso).
ac "$IKINDI"
adb shell am force-stop "$PAKET"
printf '%s' "<?xml version='1.0' encoding='utf-8' standalone='yes' ?><map><string name=\"il_plaka\">tel</string><string name=\"tel_ad\">Tromsø</string><string name=\"tel_lat\">69.6492</string><string name=\"tel_lng\">18.9553</string></map>" > /tmp/namazakisi_tv.xml
adb push /tmp/namazakisi_tv.xml /data/local/tmp/namazakisi_tv.xml >/dev/null
adb shell run-as "$PAKET" cp /data/local/tmp/namazakisi_tv.xml shared_prefs/namazakisi_tv.xml
adb shell am start -W -n "$PAKET/$SINIF.ui.PanoActivity" --es an "$IKINDI" >/dev/null
kare 23-vakit-olusmuyor 4 || true

# --- Menuden acilan ekranlar. Deneme derlemesinde kose dugmesi hep var; pencere yalniz destekleyen cihazda acilir. ---
KOSE=$(adb shell pm list features | grep -c picture_in_picture || true)
# Sira (olagan gun): 0 birlikte, 1 rehber, 2 ezber, 3 izleme, 4 kose, 5 gorunum, 6 ayarlar. Ozel gunde basa en cok iki kutu gelir.
menu() { # menu <kacinci dugme> [an]
  ac "${2:-$IKINDI}"
  local i
  for i in $(seq 1 "$1"); do tus "$ILERI" 0.5; done
  tus KEYCODE_DPAD_CENTER 2
}
menu 0
kare 30-birlikte-sure 0 || true
tus KEYCODE_DPAD_CENTER 3
kare 31-birlikte-geri-sayim 0 || true
if [ "$KOSE" != 0 ]; then
  menu 4
  kare 32-kose 2 || true
else
  # Emulator kose penceresini acamaz: ayni icerik tam ekranda cekilir (deneme derlemesine ozel `kose`).
  tohumla
  adb shell am start -W -n "$PAKET/$SINIF.ui.PanoActivity" --es an "$IKINDI" --ez kose true >/dev/null
  kare 32-kose-icerigi 4 || true
fi
# Hareketli rehber (WebView). Emulator ekran karti yazilimdir: kare suresi loga yazilir, hiz olcusu sayilmaz.
adb logcat -c || true
adb shell dumpsys webviewupdate | grep -i "current webview" || true
ekran REHBER "$IKINDI" 1
kare 33a-rehber-aciliyor 0 || true
kare 33-rehber 24 || true
tus KEYCODE_DPAD_CENTER 12
kare 34-rehber-oynuyor 0 || true
kare 34b-rehber-devam 20 || true
adb logcat -d -s Rehber:I chromium:I AndroidRuntime:E | tail -40 || true
menu 3
kare 37-izleme-bir-saat 0 || true
tus "$ILERI"
kare 37b-izleme-iki-saat 0 || true
ekran IZLE 2026-12-29T16:35:00 3
kare 37c-izleme-kerahat 0 || true
ekran KIBLE
kare 38-kible 0 || true
# Yon odanin yonudur: her dilde sag tus.
# Ilk basis yalniz oku gosterir.
for _ in 1 2 3 4; do tus KEYCODE_DPAD_RIGHT 0.5; done
kare 38b-kible-cevrildi 1 || true
ekran IMSAKIYE 2027-02-20T14:00:00
kare 39-imsakiye 0 || true
# Ezan secimi: soru, secenek, onay.
ekran EZAN
kare 70-ezan-secimi 0 || true
tus "$ILERI"; tus "$ILERI"
tus KEYCODE_DPAD_CENTER 2
kare 70b-ezan-onay 0 || true
ekran HUTBE 2027-01-01T12:30:00 8
kare 71-hutbe 0 || true
tus KEYCODE_DPAD_CENTER 8
kare 71b-hutbe-okuma 0 || true
ekran TERAVIH 2027-02-20T20:25:00
tus KEYCODE_DPAD_CENTER 1; tus KEYCODE_DPAD_CENTER 1
kare 72-teravih 1 || true
ekran TESRIK 2027-05-17T14:00:00
kare 73-tesrik 0 || true
ekran NIYET 2026-12-30T20:30:00
kare 74-oruc-niyeti 0 || true
ekran EZBER
kare 75-ezber-secimi 0 || true
tus KEYCODE_DPAD_CENTER 6
kare 75b-ezber-hafiz 0 || true
for _ in 1 2 3 4 5 6 7 8 9; do tus KEYCODE_DPAD_RIGHT 0.5; done
kare 75c-ezber-gizli 3 || true
ekran YAZ
kare 76-bize-yazin 0 || true
ac "$IKINDI"
tus "$ILERI"; tus "$ILERI"
kare 10c-menu-odak 0 || true
menu 5
kare 35-gorunum-secimi 40 || true
AYAR_SIRASI=6
# Sahurda acilma: izin sorusu, sonra izin verilmis haliyle deneme ekrani.
menu "$AYAR_SIRASI"
for _ in 1 2 3 4 5 6; do tus KEYCODE_DPAD_DOWN 0.4; done
tus KEYCODE_DPAD_CENTER 2
kare 36b-sahur-izni 0 || true
adb shell appops set "$PAKET" SYSTEM_ALERT_WINDOW allow || true
menu "$AYAR_SIRASI"
for _ in 1 2 3 4 5 6; do tus KEYCODE_DPAD_DOWN 0.4; done
tus KEYCODE_DPAD_CENTER 2
kare 36c-sahur-deneyin 0 || true
adb shell appops set "$PAKET" SYSTEM_ALERT_WINDOW default || true
menu "$AYAR_SIRASI"
kare 36-ayarlar 0 || true
for _ in 1 2 3 4 5 6 7 8 9 10; do tus KEYCODE_DPAD_DOWN 0.3; done
kare 36d-ayarlar-son 0 || true
for _ in 1 2 3 4 5 6 7 8 9 10; do tus KEYCODE_DPAD_UP 0.3; done

# --- Cihaz agi v2 UCTAN UCA (telefonu taklit eden SIFRELI istemci, curl DEGIL).
# Ayarlar -> "Telefonunuz" (ilk odak) -> QR. Debug derleme QR metnini loga yazar (TvSunucusu);
# port host'a adb forward ile acilir. Istemci /esle (202) yollar, TV kumandayla "Bu telefonu
# ekleyelim mi?" sorar, DPAD_CENTER = "Ekleyin"; istemci onayi /esle-durum ile alir, ilk sifreli
# esitlemeyi yollar (konum + kilinmamis vakit + bant acik) -> baglandi sahnesi ve ana ekran.
ISTEMCI="node scripts/tv/tv-esitleme-istemci.js"
UYELIK=/tmp/tv-uyelik.json
rm -f "$UYELIK"
adb logcat -c || true
tus KEYCODE_DPAD_CENTER 4

QR=$(adb logcat -d -s TvEsleme:D | grep -o 'namazakisi://tv?[^ ]*' | tail -1 || true)
if [ -n "$QR" ]; then
  PORT=$(echo "$QR" | sed -n 's/.*[?&]p=\([0-9]*\).*/\1/p')
  echo "QR (v2): port=$PORT"
  adb forward tcp:47555 "tcp:$PORT"
  $ISTEMCI esle "$QR" 47555 "$UYELIK" > /tmp/tv-esle.log 2>&1 &
  ESLE_PID=$!
  for _ in $(seq 1 20); do grep -q ISTEK_GONDERILDI /tmp/tv-esle.log && break; sleep 0.5; done
  cat /tmp/tv-esle.log
  kare 40-onay-soruluyor 1.5 || true
  # Uygulama çöktüyse nedeni loga düşsün (kare hattı aksi halde yalnız "socket hang up" görür).
  adb logcat -d -b crash 2>/dev/null | grep -m1 -A20 "FATAL EXCEPTION" || true
  tus KEYCODE_DPAD_CENTER 0
  wait "$ESLE_PID" || echo "UYARI: eslestirme basarisiz"
  cat /tmp/tv-esle.log
  if [ -s "$UYELIK" ]; then
    $ISTEMCI esitle 47555 "$UYELIK" bant || echo "UYARI: ilk esitleme basarisiz"
    kare 41-baglandi 0.8 || true
    kare 42-ana-telefondan 5 || true
    $ISTEMCI esitle 47555 "$UYELIK" ramazan || echo "UYARI: ramazan esitlemesi basarisiz"
    for _ in $(seq 0 "$AYAR_SIRASI"); do tus "$ILERI" 0.5; done
    tus KEYCODE_DPAD_CENTER 2
    tus KEYCODE_DPAD_CENTER 3
    kare 43-telefonlar 1 || true
    tus KEYCODE_BACK 2
    # Guvenlik kapilari: yanlis anahtar ve tekrarlanan sayac -> ikisi de sessiz 403.
    $ISTEMCI redler 47555 "$UYELIK" || echo "UYARI: ret kapilari beklendigi gibi degil"
  fi
else
  echo "UYARI: QR logda bulunamadi (TV ag adresi yok mu?)"
  adb logcat -d -s TvEsleme:D | tail -5 || true
fi

# --- Kodla giris (ag yok yedegi): Ayarlar -> Telefonunuz -> [bagli degilse kurulum] "Kodla girin". ---
adb shell am force-stop "$PAKET"
adb shell run-as "$PAKET" rm -f shared_prefs/namazakisi_cihaz_agi.xml || true
menu "$AYAR_SIRASI"
tus KEYCODE_DPAD_CENTER 4
tus "$ILERI"
tus KEYCODE_DPAD_CENTER 2
for r in 1 6 8 4; do tus "KEYCODE_$r" 0.4; done
kare 50-kod-giris 1 || true
# Yanlis son hane: kutular titrer, kenarlar kirmizi, yonlendirici metin.
for r in 8 9 3; do tus "KEYCODE_$r" 0.3; done
kare 51-kod-hata 0.2 || true
tus KEYCODE_DEL 0.5
tus KEYCODE_2 0
kare 52-kod-basari 1.1 || true
sleep 4

# --- Ekran koruyucu (Daydream; en iyi gayret) ---
adb shell am force-stop "$PAKET"
adb shell settings put secure screensaver_enabled 1 || true
adb shell settings put secure screensaver_components "$PAKET/$SINIF.ui.PanoDreamServisi" || true
adb shell settings put secure screensaver_activate_on_sleep 1 || true
# IDreamManager.dream() = islem 1; olmazsa SystemUI'nin "Somnambulator"u.
adb shell service call dreams 1 || adb shell am start -n com.android.systemui/.Somnambulator || true
sleep 5
if adb shell dumpsys dreams 2>/dev/null | grep -q "PanoDreamServisi"; then
  kare 60-ekran-koruyucu 3 || true
else
  echo "UYARI: ekran koruyucu baslatilamadi"
  adb shell dumpsys dreams 2>/dev/null | head -30 || true
fi

# --- VIDEO: menu, vakit gezme, birlikte kilalim (en gayret) ---
# Emulator `disable-animations: true` ile acilir; animator olcegi yalniz kayit icin 1 yapilir.
VIDEO="videolar-tv"
mkdir -p "$VIDEO"
adb shell input keyevent KEYCODE_WAKEUP || true
adb shell settings put global animator_duration_scale 1 || true
ac "$IKINDI"
adb shell rm -f /sdcard/odak.mp4 || true
adb shell screenrecord --time-limit 25 /sdcard/odak.mp4 &
KAYIT=$!
sleep 1.5
tus KEYCODE_BACK 2
for _ in 1 2 3; do tus "$ILERI" 1.5; done
tus KEYCODE_DPAD_CENTER 1.5
tus KEYCODE_DPAD_CENTER 2.5
tus KEYCODE_DPAD_CENTER 6
wait "$KAYIT" || true
sleep 1
if adb pull /sdcard/odak.mp4 "$VIDEO/tv-odak.mp4" >/dev/null 2>&1 && [ -s "$VIDEO/tv-odak.mp4" ]; then
  echo "video: $VIDEO/tv-odak.mp4"
else
  echo "UYARI: tv odak videosu alinamadi"
fi
# Geri sayim surerken: seccadelerin yarisi serili, sonra son saniyeler ve "Haydi namaza".
kare 31a-birlikte-yari 135 || true
sleep 125
adb shell rm -f /sdcard/birlikte.mp4 || true
adb shell screenrecord --time-limit 30 /sdcard/birlikte.mp4 || true
sleep 1
adb pull /sdcard/birlikte.mp4 "$VIDEO/tv-birlikte.mp4" >/dev/null 2>&1 || echo "UYARI: birlikte videosu alinamadi"
kare 31b-birlikte-namaz 1 || true
# Namaz ekraninda bir tus duayi ve sonraki adimlari getirir.
tus KEYCODE_DPAD_CENTER 1
kare 31c-kabul-duasi 1 || true
tus KEYCODE_DPAD_CENTER 12
kare 31d-tesbihat 8 || true
# Ikinci kayit: gorunum secimi ve ayarlar.
ac "$IKINDI"
adb shell rm -f /sdcard/menu.mp4 || true
adb shell screenrecord --time-limit 25 /sdcard/menu.mp4 &
KAYIT=$!
sleep 1.5
for _ in 1 2 3 4 5; do tus "$ILERI" 0.8; done
tus KEYCODE_DPAD_CENTER 3
for _ in 1 2; do tus "$ILERI" 2; done
tus KEYCODE_BACK 2
tus "$ILERI" 1
tus KEYCODE_DPAD_CENTER 4
wait "$KAYIT" || true
sleep 1
adb pull /sdcard/menu.mp4 "$VIDEO/tv-menu.mp4" >/dev/null 2>&1 || echo "UYARI: menu videosu alinamadi"
# Ucuncu kayit: hareketli rehber; dorduncu: ezan.
ekran REHBER "$IKINDI" 20
adb shell rm -f /sdcard/rehber.mp4 || true
adb shell screenrecord --time-limit 40 /sdcard/rehber.mp4 &
KAYIT=$!
sleep 1.5
tus KEYCODE_DPAD_CENTER 2
wait "$KAYIT" || true
adb pull /sdcard/rehber.mp4 "$VIDEO/tv-rehber.mp4" >/dev/null 2>&1 || echo "UYARI: rehber videosu alinamadi"
adb logcat -b crash -d | tail -40 || true
adb logcat -d | grep -E "ActivityManager|ActivityTaskManager|ANR|chromium" | tail -30 || true
adb logcat -c || true
EK_AYAR='<string name="ezan">YAKIN</string>'
ac 2026-12-29T17:50:50
adb shell rm -f /sdcard/ezan.mp4 || true
adb shell screenrecord --time-limit 30 /sdcard/ezan.mp4 || true
adb pull /sdcard/ezan.mp4 "$VIDEO/tv-ezan.mp4" >/dev/null 2>&1 || echo "UYARI: ezan videosu alinamadi"
adb logcat -d -s AndroidRuntime:E ActivityManager:I ActivityTaskManager:I | tail -40 || true
EK_AYAR=""
adb shell settings put global animator_duration_scale 0 || true

ls -la "$CIKIS"
