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
adb shell run-as "$PAKET" rm -f files/kart-eylemler.txt
adb shell run-as "$PAKET" cp /data/local/tmp/kart-onizleme.json files/kart-onizleme.json
adb shell cmd uimode night "$([ "$TEMA" = koyu ] && echo yes || echo no)" >/dev/null || true
adb shell input keyevent KEYCODE_HOME

cek() { # <dosya> <sira listesi> <duz>
  adb shell am broadcast --include-stopped-packages -n "$ALICI" --es sira "$2" --ez duz "$3" >/dev/null
  sleep 1
  adb shell cmd statusbar expand-notifications
  sleep 2
  adb exec-out screencap -p > "$CIKIS/$1.png"
  if [ "$3" = false ] && [[ "$2" != *,* ]]; then
    # Bildirimin KENDI dugmeleri: saat, bileklik ve bilgisayar yalniz bunlari gorur.
    adb shell am broadcast --include-stopped-packages -n "$ALICI" --es eylemler "$2" >/dev/null
  fi
  adb shell cmd statusbar collapse
  sleep 1
}

# Olcum: her dil ve turun en uzun bildirimi (kartSigma.test.ts uretir) gosterilmeden olculur.
# Cikti: ad, kapali dp, acik dp, uc noktayla kesilen alanlar.
olc() { # <cikis adi> <en cok acik dp>
  adb shell run-as "$PAKET" rm -f files/kart-olcum.txt
  for ((i = 0; i < OLCUM_SAYISI; i += 100)); do
    adb shell am broadcast --include-stopped-packages -n "$ALICI" --es olc "$i-$((i + 100))" >/dev/null
  done
  adb exec-out run-as "$PAKET" cat files/kart-olcum.txt > "$CIKIS/olcum-$1.txt" || true
  python3 - "$CIKIS/olcum-$1.txt" "$OLCUM_SAYISI" "$2" <<'PY' || HATA=1
import sys
satirlar = [s.rstrip("\n").split("\t") for s in open(sys.argv[1], encoding="utf-8") if s.count("\t") == 3]
beklenen, tavan = int(sys.argv[2]), int(sys.argv[3])
uzun = [s for s in satirlar if int(s[2]) > tavan or int(s[1]) > 48]
kesik = [s for s in satirlar if "acik:" in s[3]]
tr = max((int(s[2]) for s in satirlar if s[0].startswith("tr-")), default=0)
print(f"olculen {len(satirlar)}/{beklenen}, en yuksek acik {max((int(s[2]) for s in satirlar), default=0)}dp (Turkce {tr}dp), tavani asan {len(uzun)}, kesilen {len(kesik)}, kapalida kesilen {sum('kapali:' in s[3] for s in satirlar)}")
for s in (uzun + kesik)[:25]: print("  ", *s)
if len(satirlar) != beklenen or uzun or kesik:
    print("::error::Bildirim karti olcumu gecmedi"); sys.exit(1)
PY
}
HATA=0
if [ "$TEMA" = acik ]; then
  KART_OLCUM_DOSYASI=/tmp/kart-olcum.json npx jest kartSigma >/dev/null 2>&1 || true
  OLCUM_SAYISI=$(node -p "require('/tmp/kart-olcum.json').length")
  adb push /tmp/kart-olcum.json /data/local/tmp/kart-olcum.json >/dev/null
  adb shell run-as "$PAKET" cp /data/local/tmp/kart-olcum.json files/kart-olcum.json
  olc normal 196
  adb shell settings put system font_scale 1.3
  sleep 3
  olc buyuk 252
  adb shell settings put system font_scale 1.0
  sleep 3
fi

# Hareketli sahneler (Camideyim, Namazdayim): golgelik acikken 14 saniyelik kayit (dongu 12 sn).
if [ "$TEMA" = acik ]; then
  adb shell settings put global animator_duration_scale 1
  for ((i = 0; i < $(node -p "require('./$ORNEKLER').length"); i++)); do
    ad=$(node -p "require('./$ORNEKLER')[$i].ad")
    [[ "$ad" == *-hareket-* ]] || continue
    adb shell am broadcast --include-stopped-packages -n "$ALICI" --es sira "$i" --ez duz false >/dev/null
    sleep 1
    adb shell cmd statusbar expand-notifications
    sleep 2
    adb shell screenrecord --time-limit 14 --bit-rate 8000000 /sdcard/hareket.mp4 || true
    adb pull /sdcard/hareket.mp4 "$CIKIS/$ad.mp4" >/dev/null || true
    adb shell cmd statusbar collapse
  done
  adb shell settings put global animator_duration_scale 0
fi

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
  for i in 0 7 16 20 22 31 33 35; do cek "buyuk-$(printf %02d "$i")-$(AD "$i")" "$i" false; done
  adb shell settings put system font_scale 1.0
fi
# Dugmesi olan her ornek, resimli halde de dugmesini kendi alaninda tasimali.
adb exec-out run-as "$PAKET" cat files/kart-eylemler.txt > "$CIKIS/eylemler.txt" || true
node -e '
const o = require("./'"$ORNEKLER"'"), g = Object.fromEntries(require("fs").readFileSync(process.argv[1], "utf8").trim().split("\n").map((s) => s.split("\t")));
const eksik = o.map((x, i) => [x.ad, x.dugme ?? "", g[i] ?? ""]).filter(([, b, v]) => b && !b.split("|").every((d) => v.split("|").includes(d)));
console.log("dugmeli ornek", o.filter((x) => x.dugme).length, "eksik", eksik.length, JSON.stringify(eksik));
if (eksik.length) process.exit(1);
' "$CIKIS/eylemler.txt" || { echo "::error::Resimli kart bildirimin dugmesini siliyor"; HATA=1; }
adb logcat -d 2>/dev/null | grep -iE "BildirimKarti|Bad notification|RemoteViews" | tail -20 || true
# Kart sistemce okunamazsa uygulama coker ve kareler BOS cikar: kosuda hata olarak yazilir.
COKME=$(adb logcat -d -b crash 2>/dev/null | grep -A 25 "Process: $PAKET" || true)
if [ -n "$COKME" ]; then echo "$COKME" | head -60; echo "::error::Bildirim karti cizilirken uygulama coktu"; exit 1; fi
exit "$HATA"
