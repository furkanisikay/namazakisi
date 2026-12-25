#!/usr/bin/env bash
# Resimli bildirim kartlarinin GERCEK ekran kareleri: ornekler (bildirim-karti-ornekleri.json)
# debug derlemesindeki KartOnizlemeAlici ile gosterilir, golgelik acilip cekilir.
# Kullanim: android-bildirim-kartlari.sh <paket> <cikis dizini> <acik|koyu>
set -euo pipefail
PAKET="$1"; CIKIS="$2"; TEMA="$3"
ORNEKLER=scripts/bildirim-karti-ornekleri.json
ALICI="$PAKET/com.furkanisikay.namazakisi.onizleme.KartOnizlemeAlici"
mkdir -p "$CIKIS"
adb push "$ORNEKLER" /data/local/tmp/kart-onizleme.json >/dev/null
adb shell run-as "$PAKET" mkdir -p files
adb shell run-as "$PAKET" cp /data/local/tmp/kart-onizleme.json files/kart-onizleme.json
adb shell cmd uimode night "$([ "$TEMA" = koyu ] && echo yes || echo no)" >/dev/null || true
adb shell input keyevent KEYCODE_HOME

cek() { # <dosya> <sira listesi> <duz>
  adb shell am broadcast --include-stopped-packages -n "$ALICI" --es sira "$2" --ez duz "$3" >/dev/null
  sleep 1
  adb shell cmd statusbar expand-notifications
  sleep 2
  adb exec-out screencap -p > "$CIKIS/$1.png"
  adb shell cmd statusbar collapse
  sleep 1
}

# Uc bildirim: en ustteki acik, digerleri kapali cizilir (giydir grup adi verir, sistem toplamaz).
# Golgelikte sira yenilik/oneme gore; ucer ucer donmek her karti iki halde de gosterir.
SAYI=$(node -p "require('./$ORNEKLER').length")
AD() { node -p "require('./$ORNEKLER')[$1].ad"; }
for ((i = 0; i < SAYI; i++)); do
  cek "$(printf %02d "$i")-$(AD "$i")" "$i" false
  if [ "$TEMA" = acik ] && [[ "$(AD "$i")" == tr-* ]]; then cek "bugun-$(printf %02d "$i")-$(AD "$i")" "$i" true; fi
done
for ((i = 0; i + 2 < SAYI; i += 3)); do
  cek "$(printf 'kapali-%02d' "$i")" "$i,$((i + 1)),$((i + 2))" false
done
# Buyuk yazi ayarinda da kesilme olmamali (son hatirlatma, takvim, ayet, konum).
if [ "$TEMA" = koyu ]; then
  adb shell settings put system font_scale 1.3
  sleep 3
  for i in 0 4 13 17 19 28 30 32; do cek "buyuk-$(printf %02d "$i")-$(AD "$i")" "$i" false; done
  adb shell settings put system font_scale 1.0
fi
adb logcat -d 2>/dev/null | grep -iE "BildirimKarti|Bad notification|RemoteViews" | tail -20 || true
