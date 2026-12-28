#!/usr/bin/env bash
# Dunya kutularinin dort boyunu kutu secicisinden ana ekrana surukler ve kareler; sonda kutudaki dugmeye basar.
# Kullanim: android-dunya-kutu.sh <cikis-dizini>
set -uo pipefail
CIKTI="$1"
mkdir -p "$CIKTI"
kare() { adb exec-out screencap -p > "$CIKTI/39-dunya-$1.png"; echo "kare: 39-dunya-$1"; }
AGAC=/tmp/dunya-kutu.xml
BASLATICI=$(adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME | tail -1 | cut -d/ -f1 | tr -d '\r')
read -r EN BOY < <(adb shell wm size | sed -n 's/.*: \([0-9]*\)x\([0-9]*\).*/\1 \2/p' | tail -1)
ORTA=$((EN / 2))

# Agacta kalibi tutan ilk ogenin ortasi ("x y"). Ikinci arguman verilirse o ogeden SONRAKI ilk `widget_dims`
# ("4 × 1") bu kaliba uymali: secicide butun kutular ayni adi tasir, boylarindan ayrilir.
yeri() {
  adb shell uiautomator dump /sdcard/kutu.xml >/dev/null 2>&1
  adb pull /sdcard/kutu.xml "$AGAC" >/dev/null 2>&1
  node -e '
    const [, dosya, kalip, boyut] = process.argv;
    const d = require("fs").readFileSync(dosya, "utf8").match(/<node [^>]*>/g) || [];
    const i = d.findIndex((x, n) => new RegExp(kalip).test(x)
      && (!boyut || new RegExp(boyut).test(d.slice(n).find((y) => /widget_dims/.test(y)) || "")));
    const b = i >= 0 && d[i].match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
    if (b) console.log(((+b[1] + +b[3]) / 2) | 0, ((+b[2] + +b[4]) / 2) | 0);' "$AGAC" "$1" "${2:-}"
}
kaydir() { adb shell input swipe $ORTA $((BOY * 80 / 100)) $ORTA $((BOY * $1 / 100)) 700; sleep 2; }

# $1 boy kalibi, $2 ad, $3 birakilacak yukseklik (yuzde)
ekle() {
  local yer=""
  # Yeni temizlenen baslatici ilk uzun basisi yutabilir.
  for _ in 1 2 3; do
    adb shell input keyevent KEYCODE_HOME; sleep 3
    adb shell input swipe $ORTA $((BOY * ${4:-45} / 100)) $ORTA $((BOY * ${4:-45} / 100)) 1500; sleep 3
    yer=$(yeri 'text="(Widgets|Widget.lar|Widget)"'); [ -n "$yer" ] && break
  done
  if [ -z "$yer" ]; then kare "$2-menu-yok"; return 1; fi
  adb shell input tap $yer; sleep 4
  for _ in 1 2 3 4 5 6; do
    yer=$(yeri 'text="Namaz Ak[^"]*"'); [ -n "$yer" ] && break; kaydir 45
  done
  if [ -z "$yer" ]; then kare "$2-uygulama-yok"; return 1; fi
  adb shell input tap $yer; sleep 4
  for _ in $(seq 25); do
    yer=$(yeri 'widget_dunya_resim' "$1"); [ -n "$yer" ] && break; kaydir 50
  done
  if [ -z "$yer" ]; then kare "$2-secicide-yok"; cp "$AGAC" "$CIKTI/39-dunya-$2.xml"; return 1; fi
  kare "$2-secici"
  adb shell input draganddrop $yer $ORTA $((BOY * $3 / 100)) 2500; sleep 6
  adb shell input keyevent KEYCODE_HOME; sleep 6
}
temizle() { adb shell pm clear "$BASLATICI" >/dev/null; sleep 3; adb shell input keyevent KEYCODE_HOME; sleep 8; }

ekle '2 . 2' kucuk 40 && kare kucuk
temizle
ekle '4 . 2' genis 30 && ekle '4 . 1' serit 60 65 ; kare genis-serit
temizle
ekle '4 . 4' buyuk 40 && kare buyuk
dugme=$(yeri 'widget_kildim')
if [ -z "$dugme" ]; then echo "UYARI: kutuda Kildim dugmesi yok"; cp "$AGAC" "$CIKTI/39-dunya-dugme.xml"; exit 1; fi
adb shell input tap $dugme; sleep 3; kare buyuk-kildim-3sn; sleep 12; kare buyuk-kildim
# Aksam girdikten sonra kutu kendiliginden yeni vakte gecmis olmali (uygulama acilmadan).
adb shell date "$(TZ=Europe/Istanbul date +%m%d)1752$(TZ=Europe/Istanbul date +%Y)" >/dev/null 2>&1
adb shell am broadcast -a android.intent.action.TIME_SET >/dev/null 2>&1 || true
sleep 15; kare buyuk-aksam-girdi
adb logcat -d -s DunyaKutusu:* NamazWidget:* AndroidRuntime:E | tail -40 > "$CIKTI/39-dunya-log.txt"
