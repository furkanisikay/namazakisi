#!/usr/bin/env bash
# Hassas algilamanin GERCEK alarmla denemesi; uygulama sureci oldurulmus, basinc sahte.
# Yer 44-hassas-yer akisinda tanitildi (ogle vaktinde, durum acik). Uc soru: yukari cikinca durum kapaniyor mu,
# ofiste oturunca susuyor mu, asagi inince bir kez soruyor mu?
#   bash scripts/android-mescit-ani.sh <paket> <cikis-dizini> <ikindi saati MMDDhhmmYYYY>
set -euo pipefail
PAKET="$1"; CIKIS="$2"; IKINDI="$3"
dosya() { adb shell run-as "$PAKET" cat "shared_prefs/$1.xml" 2>/dev/null | tr -d '\r\n' || true; }
kayit() { dosya namazakisi_cami | grep -c "name=\"$1\"" || true; }
basinc() { adb emu sensor set pressure "$1" >/dev/null; }
# $1: anahtar, $2: beklenen (0/1), $3: en cok saniye
bekle() {
  for i in $(seq 1 $(($3 / 5))); do
    [ "$(kayit "$1")" = "$2" ] && { echo "$1=$2, $((i * 5)) sn"; return 0; }
    sleep 5
  done
  echo "$1=$2 olmadi, $3 sn"; return 1
}

echo "hassas kayit: $(dosya namazakisi_cami_hassas)"
basladi=$(kayit camide)
adb shell am kill "$PAKET" || true
echo "surec: $(adb shell pidof "$PAKET" || echo yok)"
adb shell dumpsys alarm | grep -A4 HASSAS_YOKLA | head -8 || true

echo "1) mescitte 4 dk, sonra bir kat yukari"
sleep 240
kaldi=$(kayit camide)
basinc 1012.85
cikti=0; bekle camide 0 420 && cikti=1
echo "halka: $(dosya namazakisi_cami_hassas | grep -o 'name="halka">[^<]*' || true)"

echo "2) ikindi, ofiste 8 dk"
# Sanal telefonda her katta ayni tek ag gorunur; ofisin aglari farkli olsun diye bu surede Wi-Fi kapali.
adb shell svc wifi disable || true
sleep 75 # mescitteki son tarama bayatlasin
adb shell "su 0 date $IKINDI" >/dev/null 2>&1 || adb shell "date $IKINDI" >/dev/null
sleep 480
sakin=$(kayit soru)
echo "halka: $(dosya namazakisi_cami_hassas | grep -o 'name="halka">[^<]*' || true)"

echo "3) bir kat asagi"
adb shell settings put global heads_up_notifications_enabled 1
adb shell svc wifi enable || true
sleep 10
basinc 1013.25
sordu=0; bekle soru 1 480 && sordu=1
sleep 2
adb exec-out screencap -p > "$CIKIS/112-hassas-6-soru.png" || true
adb shell cmd statusbar expand-notifications || true
sleep 3
# Soru sessiz kanalda, listenin altinda.
adb shell input swipe 540 1900 540 500 400 || true
sleep 2
adb exec-out screencap -p > "$CIKIS/112-hassas-7-soru-panel.png" || true
adb shell cmd statusbar collapse || true
adb shell settings put global heads_up_notifications_enabled 0
echo "gunluk: $(dosya namazakisi_cami_gunluk | grep -o 'hassas[A-Z][a-z]*' | sort | uniq -c | tr '\n' ' ')"
adb logcat -d 2>/dev/null | grep -E "HassasIzleyici|CamiGeofence" | tail -20 || true
echo "SONUC hassas: tanitinca acildi=$basladi (1), yerinde kaldi=$kaldi (1), cikinca kapandi=$cikti (1), ofiste soru=$sakin (0), inince sordu=$sordu (1)"
[ "$basladi$kaldi$cikti$sakin$sordu" = 11101 ]
