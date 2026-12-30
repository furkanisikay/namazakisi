#!/usr/bin/env bash
# ACILIS OLCUMU: bu dalin JS'ini master'inkiyle AYNI release APK uzerinde kiyaslar (soguk acilis + bellek).
# Kosum: android-ekran-goruntuleri.yml, tur=ozellik, akis_filtresi=acilis-olcumu, ref=<dal>.
#
# Native kod bir kez derlenir, yalniz JS paketi degistirilir: fark yalniz JS'ten gelir (native degisiklik OLCULMEZ).
# Ana ekranin ilk cizimi, iki pakete de gecici eklenen bir log satiriyla olculur (`am start -W` yalniz
# acilis penceresini olcer). Emulator sayisidir: mutlak deger degil, ayni kosudaki FARK anlamlidir.
set -euo pipefail

PAKET=$(node -e "console.log(require('./app.json').expo.android.package)")
CIKIS=kareler-ozellik; mkdir -p "$CIKIS"
KOK=$PWD; IS=/tmp/acilis; rm -rf "$IS"; mkdir -p "$IS"
TUR=${TUR:-3}; ACILIS=${ACILIS:-7}

# Release derlemesi depodaki 512 MB metaspace'e sigmaz ve Gradle hata vermeden asilir (yayin hatti da 1 GB verir).
(cd android && chmod +x gradlew && timeout 45m ./gradlew assembleRelease -PreactNativeArchitectures=x86_64 --no-daemon -q \
  "-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g" -Dkotlin.daemon.jvmargs=-Xmx2g)
APK=$(find android/app/build/outputs/apk/release -name '*.apk' | head -1)
ARAC=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)

git fetch -q --depth 1 origin master
git worktree add -q --detach "$IS/master" FETCH_HEAD
git worktree add -q --detach "$IS/dal" HEAD

paketle() {
  local ad="$1" d="$IS/$1"
  cp -al "$KOK/node_modules" "$d/node_modules"
  (cd "$d" && node -e '
    const fs=require("fs");const iz=(f,ara,ek)=>{const s=fs.readFileSync(f,"utf8");const y=s.replace(ara,ek);if(y===s)throw new Error("iz konamadi: "+f);fs.writeFileSync(f,y);};
    iz("index.ts",/$/,"\nconsole.log(\"OLCUM_KOD_YUKLENDI\");\n");
    iz("App.tsx","  if (!hazir) return <YuklemeEkrani />;","  if (!hazir) return <YuklemeEkrani />;\n  console.log(\"OLCUM_DIL_HAZIR\");");
    iz("App.tsx","  // Tema yuklenirken bekle\n  if (yukleniyor) {\n    return <YuklemeEkrani />;\n  }","  if (yukleniyor) {\n    return <YuklemeEkrani />;\n  }\n  console.log(\"OLCUM_TEMA_HAZIR\");");
    iz("src/presentation/screens/AnaSayfa.tsx",/(export const AnaSayfa\b[^\n]*=>\s*\{\n)/,"$1  React.useState(() => console.log(\"OLCUM_CIZIM_BASLADI\"));\n  React.useEffect(() => { console.log(\"OLCUM_ANA_EKRAN\"); }, []);\n");'
   npx expo export:embed --platform android --dev false --minify false --entry-file index.ts \
     --bundle-output "$IS/$ad.js" --assets-dest "$IS/$ad-res" >/dev/null)
  mkdir -p "$IS/$ad-apk/assets"
  sed -i '1i nativeLoggingHook("OLCUM_PAKET_BASLADI",1);' "$IS/$ad.js"
  "$KOK"/node_modules/hermes-compiler/hermesc/linux64-bin/hermesc -O -w -emit-binary \
    -out "$IS/$ad-apk/assets/index.android.bundle" "$IS/$ad.js"
  cp "$APK" "$IS/$ad-ham.apk"
  # Paket SIKISTIRILMADAN durur (-0): Hermes onu dosyadan esler, sikisiksa belleğe acar.
  (cd "$IS/$ad-apk" && zip -q -0 "$IS/$ad-ham.apk" assets/index.android.bundle)
  "$ARAC/zipalign" -f -P 16 4 "$IS/$ad-ham.apk" "$IS/$ad.apk"
  "$ARAC/apksigner" sign --ks "$KOK/android/app/debug.keystore" --ks-pass pass:android --key-pass pass:android "$IS/$ad.apk"
}
paketle master; paketle dal

adb root >/dev/null 2>&1 || true
adb wait-for-device
bash scripts/emulator-hazir-bekle.sh
adb uninstall "$PAKET" >/dev/null 2>&1 || true
adb install "$IS/master.apk"
for izin in POST_NOTIFICATIONS ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION ACCESS_BACKGROUND_LOCATION; do
  adb shell pm grant "$PAKET" "android.permission.$izin" || true
done
adb shell settings put global hide_error_dialogs 1 || true
adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1 >/dev/null
VT=/data/data/$PAKET/databases/RKStorage
for _ in $(seq 1 40); do adb shell ls "$VT" >/dev/null 2>&1 && break; sleep 3; done
sleep 5; adb shell am force-stop "$PAKET"
# Kurulum sihirbazi degil dolu ana ekran olculsun (release'te run-as yok; google_apis imaji root verir).
for ek in "" -wal -shm; do adb pull "$VT$ek" "$IS/RKStorage$ek" >/dev/null 2>&1 || true; done
node scripts/android-tohumla.js "$IS/RKStorage" --varyant ozellik --tema acik
SAHIP=$(adb shell stat -c %u:%g "$VT" | tr -d '\r')
adb shell rm -f "$VT-wal" "$VT-shm" "$VT-journal"
adb push "$IS/RKStorage" "$VT" >/dev/null
adb shell chown "$SAHIP" "$VT"; adb shell restorecon "$VT"

: > "$IS/olcum.tsv"; : > "$IS/adim.tsv"
olc() {
  local ad="$1" n="$2" bas ana pss
  adb shell am force-stop "$PAKET"; sleep 3
  adb logcat -c
  adb shell am start -W -n "$PAKET/.MainActivity" > "$IS/start.txt"
  for _ in $(seq 1 40); do adb logcat -d -s ReactNativeJS | grep -q OLCUM_ANA_EKRAN && break; sleep 1; done
  sleep 12
  adb logcat -d -v epoch > "$IS/log.txt"
  bas=$(grep -m1 "START u0.*$PAKET" "$IS/log.txt" | awk '{print $1}')
  ana=$(grep -m1 OLCUM_ANA_EKRAN "$IS/log.txt" | awk '{print $1}')
  pss=$(adb shell dumpsys meminfo "$PAKET" | awk '/TOTAL PSS:/{print $3; exit}')
  [ -n "$bas" ] && [ -n "$ana" ] || { echo "UYARI: olcum eksik ($ad $n)"; tail -40 "$IS/log.txt"; return 0; }
  # Adim adim sureler (yalniz sayilan acilislar).
  [ "$n" -gt 1 ] && grep -o '^ *[0-9.]*\|OLCUM_[A-Z_]*' "$IS/log.txt" | awk -v b="$bas" -v ad="$ad" '/^ *[0-9]/{t=$1;next}!($0 in g){g[$0]=1;printf "%s\t%s\t%d\n",ad,$0,(t-b)*1000}' >> "$IS/adim.tsv"
  # Her turun ilk acilisi atilir: kurulumdan sonraki ilk acilis sogugun da sogugudur.
  [ "$n" -gt 1 ] && printf '%s\t%s\t%s\t%s\n' "$ad" "$(awk "BEGIN{printf \"%d\",($ana-$bas)*1000}")" \
    "$(awk '/TotalTime/{print $2}' "$IS/start.txt" | tr -d '\r')" "$pss" | tee -a "$IS/olcum.tsv"
  return 0
}
for _ in $(seq 1 "$TUR"); do
  for ad in master dal; do
    adb install -r "$IS/$ad.apk" >/dev/null
    for n in $(seq 1 "$ACILIS"); do olc "$ad" "$n"; done
    adb exec-out screencap -p > "$CIKIS/acilis-$ad.png" || true
  done
done
cp "$IS/olcum.tsv" "$CIKIS/acilis-olcum.tsv"
node - "$IS" > "$CIKIS/performans-ozet.md" <<'JS'
const fs = require('fs'), d = process.argv[2];
const r = fs.readFileSync(`${d}/olcum.tsv`, 'utf8').trim().split('\n').map((s) => s.split('\t'));
const orta = (x) => { const s = [...x].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
console.log('| JS | n | Ana ekran ilk çizim (ortanca ms) | en az–en çok | Pencere (ms) | Bellek PSS (MB) |\n|---|---|---|---|---|---|');
for (const ad of ['master', 'dal']) {
  const k = r.filter((x) => x[0] === ad), s = (i) => k.map((x) => +x[i]);
  console.log(`| ${ad} | ${k.length} | ${orta(s(1))} | ${Math.min(...s(1))}–${Math.max(...s(1))} | ${orta(s(2))} | ${(orta(s(3)) / 1024).toFixed(1)} |`);
}
const m = fs.readFileSync(`${d}/adim.tsv`, 'utf8').trim().split('\n').map((x) => x.split('\t'));
console.log('\n| Adım (ortanca ms) | master | dal |\n|---|---|---|');
for (const adim of [...new Set(m.map((x) => x[1]))]) {
  const o = (ad) => orta(m.filter((x) => x[0] === ad && x[1] === adim).map((x) => +x[2]));
  console.log(`| ${adim} | ${o('master')} | ${o('dal')} |`);
}
JS
cat "$CIKIS/performans-ozet.md"
