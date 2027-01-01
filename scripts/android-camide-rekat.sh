#!/usr/bin/env bash
# Camide rekat saymanin uctan uca denemesi: 46-camide-rekat akisi yeri tanitti, kisi aksam vaktinde "camide".
# 1) Aksam tam sayilir, cikinca isaretlenir ve geri alinir. 2) Yatsida yeniden girilir, namaz yarim sayilir, sorulur.
#   bash scripts/android-camide-rekat.sh <paket> <cikis-dizini> <yatsi saati MMDDhhmmYYYY>
set -euo pipefail
PAKET="$1"; R="$2/113-camide"; YATSI="$3"
dosya() { adb shell run-as "$PAKET" cat "shared_prefs/$1.xml" 2>/dev/null | tr -d '\r\n' || true; }
kayit() { dosya namazakisi_cami | grep -c "name=\"$1\"" || true; }
basinc() { adb emu sensor set pressure "$1" >/dev/null; }
kare() { adb exec-out screencap -p > "$1" || echo "UYARI: kare alinamadi ($1)"; }
temizle() { adb shell service call notification 1 >/dev/null 2>&1 || true; }
bekle() {
  for i in $(seq 1 $(($3 / 5))); do
    [ "$(kayit "$1")" = "$2" ] && { echo "$1=$2, $((i * 5)) sn"; return 0; }
    sleep 5
  done
  echo "$1=$2 olmadi, $3 sn"; return 1
}
# Uygulamanin on plan servisi acik mi (1/0)?
servis() { adb shell dumpsys activity services "$PAKET" | grep -A25 "RekatTelefonServisi" | grep -c "isForeground=true" || true; }
bildirimler() { adb shell dumpsys notification --noredact | grep -E "pkg=$PAKET|android.(title|text)=" | grep -A2 "pkg=$PAKET" | sed 's/^ */  /' | head -30 || true; }
# Panel acikken metni uyan dugmeye basar; kapaliysa once acar.
bas() {
  local yer
  for _ in 1 2; do
    adb shell uiautomator dump /sdcard/p.xml >/dev/null 2>&1 || true
    yer=$(adb exec-out cat /sdcard/p.xml | node -e 'const s=require("fs").readFileSync(0,"utf8");const r=new RegExp("text=\"("+process.argv[1]+")\"","i");const d=(s.match(/<node [^>]*>/g)||[]).find(x=>r.test(x));const b=d&&d.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);if(b)console.log((+b[1]+ +b[3])/2|0,(+b[2]+ +b[4])/2|0)' "$1" || true)
    if [ -n "$yer" ]; then adb shell input tap $yer; sleep 2; return 0; fi
    adb shell input swipe 540 1700 540 700 400; sleep 2
  done
  echo "UYARI: dugme yok ($1)"
}
panel() { adb shell cmd statusbar expand-notifications || true; sleep 4; }
# Yerin karti kapaliysa acar (metne en yakin "Genislet").
ac() {
  local yer
  adb shell uiautomator dump /sdcard/p.xml >/dev/null 2>&1 || true
  yer=$(adb exec-out cat /sdcard/p.xml | node -e 'const s=require("fs").readFileSync(0,"utf8");const o=(r)=>(s.match(/<node [^>]*>/g)||[]).filter(x=>r.test(x)).map(x=>x.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)).map(b=>[(+b[1]+ +b[3])/2|0,(+b[2]+ +b[4])/2|0]);const k=o(/text="[^"]*(Eklediğim yer|Camidesiniz|Camide misiniz)/)[0];const g=k&&o(/content-desc="Genişlet"/).sort((a,b)=>Math.abs(a[1]-k[1])-Math.abs(b[1]-k[1]))[0];if(g)console.log(g.join(" "))' || true)
  if [ -n "$yer" ]; then adb shell input tap $yer; sleep 2; fi
}
kapat() { adb shell cmd statusbar collapse || true; sleep 1; }

basladi=$(kayit camide); temizle; sleep 2
bekliyor=$(servis)
panel; kare "$R-5-bekliyor.png"; ac; kare "$R-5-bekliyor-acik.png"; bildirimler; kapat
echo "rahatsiz etmeyin: $(adb shell settings get global zen_mode)"

echo "1) aksam, bastan sona"
node scripts/rekat-emulator-besle.js cep-3-2 "/tmp/camide-tam" --cep || echo "UYARI: rekat kaydi oynatilamadi"
sleep 5
echo "sonuc: $(dosya namazakisi_rekat | grep -o 'cami_sonuc">[^<]*' || true)"
bitti=$(servis)
panel; kare "$R-6-bitince.png"; kapat
# Isaret cikista verilir; surec o arada olse de sonuc diskte durur.
adb shell am kill "$PAKET" || true
echo "surec: $(adb shell pidof "$PAKET" || echo yok)"
sleep 45
temizle
basinc 1012.85
cikti=0; bekle camide 0 420 && cikti=1
sleep 4
panel; kare "$R-7-kabul.png"; bildirimler
bas "Geri al"
sleep 8; kare "$R-8-geri-alindi.png"; kapat

echo "2) yatsi, yeniden giris"
adb shell svc wifi disable || true
sleep 75
adb shell "su 0 date $YATSI" >/dev/null 2>&1 || adb shell "date $YATSI" >/dev/null
sleep 200
temizle # saat atlayinca biriken hatirlatmalar soruyu asagi iter
adb shell svc wifi enable || true
sleep 10
basinc 1013.25
sordu=0; bekle soru 1 480 && sordu=1
panel; ac; kare "$R-9-soru.png"; bas "Evet, camideyim|Namaz modunu aç"; sleep 6
temizle; panel; ac; kare "$R-9-yatsi.png"; kapat
yeniden=$(servis)
node scripts/rekat-emulator-besle.js cep-3-2 "/tmp/camide-yarim" --son 45 --cep || echo "UYARI: rekat kaydi oynatilamadi"
sleep 8
echo "sonuc: $(dosya namazakisi_rekat | grep -o 'cami_sonuc">[^<]*' || true)"
panel; ac; bas "Saymayı kapat"; sleep 3; kare "$R-10-kapatildi.png"; kapat
kapandi=$(servis)
sleep 150
basinc 1012.85
cikti2=0; bekle camide 0 420 && cikti2=1
sleep 4
panel; kare "$R-11-yarim.png"; bildirimler; kapat

sleep 15
for ek in "" -wal -shm; do adb exec-out run-as "$PAKET" cat "databases/RKStorage$ek" > "/tmp/camide.db$ek" 2>/dev/null || true; done
python3 -c 'import sqlite3
for s in sqlite3.connect("/tmp/camide.db").execute("select key,substr(value,-500) from catalystLocalStorage where key like \"namaz_gun_%\" order by key desc limit 2"): print(*s)' || true
echo "gunluk: $(dosya namazakisi_cami_gunluk | tail -c 1500)"
adb shell dumpsys vibrator_manager | grep -i namazakisi | tail -30 || true
adb logcat -d 2>/dev/null | grep -E " Rekat *:|FATAL|ForegroundService|CamiGeofence|HassasIzleyici" | tail -30 || true
echo "SONUC camide rekat: girdi=$basladi (1), bekledi=$bekliyor (1), bitince servis=$bitti (0), cikti=$cikti (1), sordu=$sordu (1), yeniden bekledi=$yeniden (1), kapatinca=$kapandi (0), cikti=$cikti2 (1)"
[ "$basladi$bekliyor$bitti$cikti$sordu$yeniden$kapandi$cikti2" = 11011101 ]
