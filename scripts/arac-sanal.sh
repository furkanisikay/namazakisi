#!/usr/bin/env bash
# Android Auto ekranlarini SANAL ARACTA (Android Automotive emulatoru) acar ve kare ceker.
# Ayni CarAppService'i imajla gelen Google sablon cizicisi cizer; Android Auto telefonda Play oturumu
# istedigi icin CI'da kosmaz. Debug APK gerekir (`CarAppActivity` yalniz debug'da).
#   bash scripts/arac-sanal.sh <apk> <cikis-dizini>
set -euo pipefail
APK="$1"; CIKIS="$2"; PAKET=com.furkanisikay.namazakisi
mkdir -p "$CIKIS"
adb wait-for-device
KUL=$(adb shell am get-current-user | tr -d '\r')
echo "kullanici: $KUL"
adb shell pm list packages | grep -i templates || echo "UYARI: sablon cizici yok"
adb install -r -g "$APK"
for izin in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do
  adb shell pm grant --user "$KUL" "$PAKET" "android.permission.$izin" || true
done

# Widget yuku (vakitlerin kaynagi; normalde JS yazar): simdi ogle icinde, cikisa 41 dk.
node scripts/arac-tohum.js "$(adb shell date +%s | tr -d '\r')" > /tmp/arac-widget.xml
adb push /tmp/arac-widget.xml /data/local/tmp/arac-widget.xml >/dev/null
adb shell "run-as $PAKET --user $KUL sh -c 'mkdir -p shared_prefs && cat /data/local/tmp/arac-widget.xml > shared_prefs/namazakisi_widget.xml'"

# Arac ekrani konum ISTEMEZ: Camideyim'in son merkezi ya da son bilinen konum okunur. Emulatorde
# dinleyen olmadigindan `geo fix` kayit birakmaz, deneme saglayicisi da kabuga kapalidir -> merkez yazilir (Dilovasi).
cat > /tmp/arac-cami.xml <<XML
<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map><string name="yenileme">{&quot;lat&quot;:40.78,&quot;lng&quot;:29.535,&quot;yaricapM&quot;:500,&quot;sonMs&quot;:$(adb shell date +%s | tr -d '\r')000}</string></map>
XML
adb push /tmp/arac-cami.xml /data/local/tmp/arac-cami.xml >/dev/null
adb shell "run-as $PAKET --user $KUL sh -c 'cat /data/local/tmp/arac-cami.xml > shared_prefs/namazakisi_cami.xml'"
adb shell am start --user "$KUL" -n "$PAKET/androidx.car.app.activity.CarAppActivity"
EKRAN=$(adb shell dumpsys SurfaceFlinger --display-id | grep -oE '^Display [0-9]+' | head -1 | cut -d' ' -f2)
kare() { adb shell screencap -d "$EKRAN" -p /data/local/tmp/k.png && adb pull /data/local/tmp/k.png "$CIKIS/$1.png" >/dev/null; echo "kare $1"; }
sleep 15; kare 01-acilis
sleep 10; kare 02-camiler
adb shell dumpsys activity activities | grep -m3 -i resumed || true
adb logcat -d | grep -iE "NamazArac|CarApp|FATAL|AndroidRuntime" | tail -80 > "$CIKIS/gunluk.txt" || true
adb shell dumpsys location | head -60 > "$CIKIS/konum.txt" || true
