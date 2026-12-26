#!/usr/bin/env bash
# Kedili kutuyu baslaticinin kutu secicisinden ana ekrana surukler, kareler, kutudaki Kildim'a basip yeniden kareler.
# Kullanim: android-kedi-kutu.sh <cikis-dizini>
set -uo pipefail
CIKTI="$1"
mkdir -p "$CIKTI"
kare() { adb exec-out screencap -p > "$CIKTI/38-kutu-$1.png"; }

# Agacta kalibi tutan ilk ogenin ortasi ("x y"); yoksa bos.
yeri() {
  adb shell uiautomator dump /sdcard/kutu.xml >/dev/null 2>&1
  adb pull /sdcard/kutu.xml /tmp/kutu.xml >/dev/null 2>&1
  node -e '
    const s = require("fs").readFileSync("/tmp/kutu.xml", "utf8");
    const d = (s.match(/<node [^>]*>/g) || []).find((x) => new RegExp(process.argv[1]).test(x));
    const b = d && d.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
    if (b) console.log(((+b[1] + +b[3]) / 2) | 0, ((+b[2] + +b[4]) / 2) | 0);' "$1"
}

read -r EN BOY < <(adb shell wm size | sed -n 's/.*: \([0-9]*\)x\([0-9]*\).*/\1 \2/p' | tail -1)
ORTA=$((EN / 2))
adb shell input keyevent KEYCODE_HOME
sleep 3
adb shell input swipe $ORTA $((BOY * 45 / 100)) $ORTA $((BOY * 45 / 100)) 1500
sleep 3
dugme=$(yeri 'text="(Widgets|Widget.lar|Widget)"')
if [ -z "$dugme" ]; then kare menu-yok; exit 1; fi
adb shell input tap $dugme
sleep 4
for _ in 1 2 3 4 5 6; do
  uygulama=$(yeri 'text="Namaz Ak[^"]*"')
  [ -n "$uygulama" ] && break
  adb shell input swipe $ORTA $((BOY * 80 / 100)) $ORTA $((BOY * 45 / 100)) 500
  sleep 2
done
if [ -z "$uygulama" ]; then kare uygulama-yok; exit 1; fi
adb shell input tap $uygulama
sleep 4
for _ in 1 2 3 4 5 6 7 8; do
  kedi=$(yeri 'widget_kedi_anlam')
  [ -n "$kedi" ] && break
  adb shell input swipe $ORTA $((BOY * 80 / 100)) $ORTA $((BOY * 60 / 100)) 700
  sleep 2
done
if [ -z "$kedi" ]; then echo "UYARI: kedili kutu secicide bulunamadi"; cp /tmp/kutu.xml "$CIKTI/38-kutu.xml"; exit 1; fi
kare secicide
adb shell input draganddrop $kedi $ORTA $((BOY * 40 / 100)) 2500
sleep 8
adb shell input keyevent KEYCODE_HOME
sleep 4
kare ana-ekranda
dugme=$(yeri 'widget_kildim_dugme')
if [ -z "$dugme" ]; then echo "UYARI: kutuda Kildim dugmesi yok"; exit 1; fi
adb shell input tap $dugme
basildi=$SECONDS
for sn in 3 10 25 45; do
  while [ $((SECONDS - basildi)) -lt $sn ]; do sleep 1; done
  kare kildim-$sn-sn
done
