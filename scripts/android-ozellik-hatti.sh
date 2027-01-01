#!/usr/bin/env bash
# OZELLIK TURU (Android): yeni ekranlarin karelerini ceker — magaza turundan AYRI.
# android-ekran-goruntuleri.yml icinden `bash scripts/android-ozellik-hatti.sh <profil> <tema...>`
# ile cagrilir (ornek: `telefon acik koyu`, `tablet acik`).
#
# Magaza hattinin (android-kare-hatti.sh) dersleri burada da gecerli:
#   - emulator-runner `script` girdisinin her satirini ayri `sh` ile calistirir
#     → tum adimlar TEK bash betiginde;
#   - `uiautomator dump` geri sayim yuzunden bos doner → dolasma Maestro ile;
#   - Maestro `takeScreenshot` yolunu ~/.maestro/tests/<zaman>/<akis>/takeScreenshot/
#     altina yazar → kareler oradan toplanir;
#   - RKStorage WAL'dadir → uc dosya cekilir, tohumlayici ana dosyaya indirir.
#
# FARK: her akistan ONCE uygulama durdurulup YENIDEN tohumlanir. Akis dosyasinin
# basindaki `# tohum: <varyant>` satiri varyanti secer (ozellik | sade | butce;
# bkz. scripts/ozellik-tohum-verisi.js). Boylece sade gorunum ya da yogun butce
# tohumu diger akislari bozmaz ve her akis temiz acilistan baslar.
set -euo pipefail

# Kare degil acilis olcumu istendiyse kendi betigi kosar (dal ile master, ayni emulatorde).
[ "${AKIS_FILTRESI:-}" = "acilis-olcumu" ] && exec bash scripts/android-acilis-olcumu.sh

PROFIL="${1:?profil etiketi (telefon|tablet) gerekli}"
shift
TEMALAR=("$@")
[ "${#TEMALAR[@]}" -eq 0 ] && TEMALAR=(acik)

PAKET=$(node -e "console.log(require('./app.json').expo.android.package)")
echo "paket: $PAKET  profil: $PROFIL  temalar: ${TEMALAR[*]}"
CIKIS="kareler-ozellik"
mkdir -p "$CIKIS"

adb wait-for-device
bash scripts/emulator-hazir-bekle.sh
adb reverse tcp:8081 tcp:8081

APK=$(find android -name '*.apk' -path '*debug*' | head -1)
[ -z "$APK" ] && { echo "debug APK bulunamadi"; exit 1; }
adb install -r "$APK"

# ACCESS_BACKGROUND_LOCATION: Camideyim acik tohumlandigi icin ("Her zaman" yoksa sayfa izin uyarisi gosterir).
for izin in POST_NOTIFICATIONS ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION ACCESS_BACKGROUND_LOCATION; do
  adb shell pm grant "$PAKET" "android.permission.$izin" || true
done
# pixel_tablet imaji konum servisi KAPALI aciliyor: Kible "Konum servislerine erisilemiyor"
# deyip kamera yon cumlesini/kalibrasyon rehberini hic cizmiyordu (telefon imaji acik gelir).
adb shell cmd location set-location-enabled true || adb shell settings put secure location_mode 3 || true
adb emu geo fix 28.9784 41.0082 || true

# Veritabani ancak uygulama bir kez calistiktan sonra olusur.
adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1
for i in $(seq 1 40); do
  if adb shell run-as "$PAKET" ls databases/RKStorage >/dev/null 2>&1; then
    echo "RKStorage olustu (${i}. deneme)"
    break
  fi
  sleep 5
done
sleep 5
adb shell am force-stop "$PAKET"
sleep 2

# JS dev mode KAPALI ("Open debugger to view warnings." balonu sekmeleri ortuyordu).
cat > /tmp/tercihler.xml <<XML
<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
    <boolean name="js_dev_mode_debug" value="false" />
    <boolean name="js_minify_debug" value="true" />
</map>
XML
adb push /tmp/tercihler.xml /data/local/tmp/tercihler.xml
adb shell run-as "$PAKET" mkdir -p shared_prefs
adb shell run-as "$PAKET" cp /data/local/tmp/tercihler.xml "shared_prefs/${PAKET}_preferences.xml"

# Sistem hata/ANR pencerelerini gizle: yuklu emulatorde "Pixel Launcher isn't
# responding" penceresi uygulamanin ustune acilip TUM akislari dusurdu (b830769).
adb shell settings put global hide_error_dialogs 1 || true

# Gercek bildirimlerin heads-up bandi (or. tohumdaki Evvabin hatirlatmasi) karenin
# ustune biniyordu (20-now-bar). Bildirimler yine kurulur, yalniz ekrana inmez.
adb shell settings put global heads_up_notifications_enabled 0 || true

# Temiz durum cubugu (SystemUI demo modu).
adb shell settings put global sysui_demo_allowed 1
DEMO="adb shell am broadcast -a com.android.systemui.demo -e command"
$DEMO enter
$DEMO clock -e hhmm 0941
$DEMO battery -e level 100 -e plugged false
$DEMO network -e fully true
$DEMO network -e wifi show -e level 4 -e fully true
$DEMO network -e mobile show -e datatype none -e level 4 -e fully true
$DEMO notifications -e visible false

# Uygulamayi durdurur ve AsyncStorage'i verilen varyant + temayla yeniden tohumlar.
tohumla() {
  local varyant="$1" tema="$2"
  adb shell am force-stop "$PAKET"
  sleep 1
  rm -f /tmp/RKStorage /tmp/RKStorage-wal /tmp/RKStorage-shm
  adb exec-out run-as "$PAKET" cat databases/RKStorage > /tmp/RKStorage
  for ek in wal shm; do
    if adb shell run-as "$PAKET" ls "databases/RKStorage-$ek" >/dev/null 2>&1; then
      adb exec-out run-as "$PAKET" cat "databases/RKStorage-$ek" > "/tmp/RKStorage-$ek"
    fi
  done
  node scripts/android-tohumla.js /tmp/RKStorage --varyant "$varyant" --tema "$tema"
  adb push /tmp/RKStorage /data/local/tmp/RKStorage >/dev/null
  adb shell run-as "$PAKET" cp /data/local/tmp/RKStorage databases/RKStorage
  adb shell run-as "$PAKET" rm -f databases/RKStorage-journal databases/RKStorage-wal databases/RKStorage-shm || true
  # Camideyim ayarlari native SharedPreferences'tadir (CamiDepo) — harita ve sinir
  # ayari kareleri icin ACIK tohumlanir.
  node scripts/ozellik-tohum-verisi.js --cami-xml > /tmp/namazakisi_cami.xml
  adb push /tmp/namazakisi_cami.xml /data/local/tmp/namazakisi_cami.xml >/dev/null
  adb shell run-as "$PAKET" mkdir -p shared_prefs
  adb shell run-as "$PAKET" cp /data/local/tmp/namazakisi_cami.xml shared_prefs/namazakisi_cami.xml
  # "Kendi dosyaniz" kaydi (SesIceAktarici): `ses` tohumundaki olu URI bizimmis gibi kayitli.
  node scripts/ozellik-tohum-verisi.js --ses-xml > /tmp/namazakisi_ses_ice_aktarim.xml
  adb push /tmp/namazakisi_ses_ice_aktarim.xml /data/local/tmp/namazakisi_ses_ice_aktarim.xml >/dev/null
  adb shell run-as "$PAKET" cp /data/local/tmp/namazakisi_ses_ice_aktarim.xml shared_prefs/namazakisi_ses_ice_aktarim.xml
}

# Ekrandaki ilk uyan dugume dokunur. $1: dugum satirina uygulanan JS duzenli ifadesi.
dugum_dokun() {
  local yer
  adb shell uiautomator dump /sdcard/panel.xml >/dev/null 2>&1 || true
  adb pull /sdcard/panel.xml /tmp/panel.xml >/dev/null 2>&1 || true
  yer=$(node -e 'const s=require("fs").readFileSync("/tmp/panel.xml","utf8");const d=(s.match(/<node [^>]*>/g)||[]).find(x=>eval(process.argv[1]).test(x));const b=d&&d.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);if(b)console.log((+b[1]+ +b[3])/2|0,(+b[2]+ +b[4])/2|0)' "$1" || true)
  if [ -n "$yer" ]; then adb shell input tap $yer || true; else echo "UYARI: dugum bulunamadi ($1)"; fi
  sleep 2
}

kare() { adb exec-out screencap -p > "$1" || echo "UYARI: kare alinamadi ($1)"; }

# Yarinin imsagindan $1 dk once (AAGGssddYYYY, Istanbul; uygulamanin hesabiyla ayni yontem).
yarinin_imsagi() {
  TZ=Europe/Istanbul node -e 'const a=require("adhan");const t=new Date(Date.now()+864e5);const v=new a.PrayerTimes(new a.Coordinates(41.0082,28.9784),t,a.CalculationMethod.Turkey()).fajr;const d=new Date(v.getTime()-process.argv[1]*6e4);const p=n=>String(n).padStart(2,"0");console.log(p(d.getMonth()+1)+p(d.getDate())+p(d.getHours())+p(d.getMinutes())+d.getFullYear())' -- "$1"
}

# Tohumun bugununden $1 gun sonraki aksamin girisinden $2 dk sonra (AAGGssddYYYY, Istanbul).
aksam_ani() {
  TZ=Europe/Istanbul node -e 'const a=require("adhan");const[y,m,g]=process.argv[1].split("-").map(Number);const v=new a.PrayerTimes(new a.Coordinates(41.0082,28.9784),new Date(y,m-1,g+ +process.argv[2]),a.CalculationMethod.Turkey()).maghrib;const d=new Date(v.getTime()+process.argv[3]*6e4);const p=n=>String(n).padStart(2,"0");console.log(p(d.getMonth()+1)+p(d.getDate())+p(d.getHours())+p(d.getMinutes())+d.getFullYear())' -- "$(date +%F)" "$1" "$2"
}

# Cihaz saatini kurar (AAGGssddYYYY, Istanbul). google_apis imaji `adb root` verir; adbd yeniden
# basladigi icin Metro'nun `reverse` kapisi yeniden kurulur.
saat_kur() {
  adb root >/dev/null 2>&1 || true
  adb wait-for-device
  adb reverse tcp:8081 tcp:8081 || true
  adb shell settings put global auto_time 0 || true
  adb shell date "$1" >/dev/null 2>&1 || echo "UYARI: cihaz saati kurulamadi ($1)"
  # Durum cubugu bildirimle ayni saati gostersin.
  $DEMO clock -e hhmm "${1:4:4}" >/dev/null 2>&1 || true
  echo "cihaz saati: $(adb shell date '+%F %H:%M' | tr -d '\r')"
}
saati_geri_al() {
  saat_kur "$(TZ=Europe/Istanbul date +%m%d%H%M%Y)"
  $DEMO clock -e hhmm 0941 >/dev/null 2>&1 || true
}

# Kilit ekranini ceker: ekran kapanip acilir, bildirimler bosaltilir (sahneyi ortmesinler).
kilit_karesi() {
  adb shell service call notification 1 >/dev/null 2>&1 || true
  adb shell input keyevent KEYCODE_SLEEP || true
  sleep 3
  adb shell input keyevent KEYCODE_WAKEUP || true
  sleep 4
  adb exec-out screencap -p > "$1" || echo "UYARI: kilit ekrani karesi alinamadi ($1)"
  adb shell wm dismiss-keyguard >/dev/null 2>&1 || adb shell input keyevent KEYCODE_MENU || true
  sleep 2
}

# Duvar kagidi anlari (docs/ajan/gunun-ayeti.md > Anlar): namazda ve camide hali native depoya
# yazilip uygulamanin kendi "durum degisti" alicisi cagrilir; cuma, iftar ve bayram icin cihaz o
# gune alinir ve uygulama acilir (pencereleri JS yazar).
duvar_an_kareleri() {
  local bitis an ad saat yazi
  adb root >/dev/null 2>&1 || true
  adb wait-for-device
  adb reverse tcp:8081 tcp:8081 || true
  # ad:saat (Istanbul, aralik sonu): sahnenin isigi vakte gore degisir.
  for ad in namazda:1330 namazda-imsak:0730 namazda-aksam:1800 namazda-yatsi:2030 camide:1330 camide-gece:2030; do
    saat="${ad#*:}"; ad="${ad%%:*}"; an="${ad%%-*}"
    saat_kur "$(TZ=Europe/Istanbul date +%m%d)$saat$(TZ=Europe/Istanbul date +%Y)"
    bitis=$(( ($(adb shell date +%s | tr -d '\r') + 1800) * 1000 ))
    adb shell am force-stop "$PAKET"
    if [ "$an" = "namazda" ]; then
      yazi="{&quot;plan&quot;:{&quot;tur&quot;:&quot;ogle&quot;,&quot;bitisMs&quot;:$bitis}}"
      printf '<map><string name="kaynaklar">%s</string></map>' "$yazi" > /tmp/an.xml
      adb push /tmp/an.xml /data/local/tmp/an.xml >/dev/null
      adb shell run-as "$PAKET" cp /data/local/tmp/an.xml shared_prefs/namazakisi_namaz_modu.xml
    else
      yazi="{&quot;yerId&quot;:&quot;kare&quot;,&quot;ad&quot;:&quot;Cami&quot;,&quot;girisMs&quot;:1,&quot;bitisMs&quot;:$bitis}"
      printf '<map><string name="camide">%s</string></map>' "$yazi" > /tmp/an.xml
      adb push /tmp/an.xml /data/local/tmp/an.xml >/dev/null
      adb shell run-as "$PAKET" cp /data/local/tmp/an.xml shared_prefs/namazakisi_cami.xml
    fi
    adb shell am broadcast --include-stopped-packages -a "$PAKET.SAAT_DURUMU" -n "$PAKET/.wear.SaatDurumAlicisi" || true
    sleep 12
    kilit_karesi "$1/71-duvar-an-$ad.png"
    adb shell am force-stop "$PAKET"
    adb shell run-as "$PAKET" rm -f shared_prefs/namazakisi_cami.xml shared_prefs/namazakisi_namaz_modu.xml
  done
  for an in cuma:010813102027 cikis:010814102027 iftar:021519002027 bayram-imsak:030906302027 bayram:030909302027; do
    saat_kur "${an#*:}"
    adb shell am force-stop "$PAKET"
    adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1 >/dev/null
    sleep 45
    adb shell input keyevent KEYCODE_HOME || true
    kilit_karesi "$1/71-duvar-an-${an%%:*}.png"
  done
  saati_geri_al
}

# Saatte bir degisen ayet: kayit elle yazilir, uygulama bir kez acilip plani kurar ve KAPATILIR;
# saat basi yalniz native alarmla gecilir. Uc kare: 14:5x, 15:0x, 16:0x (kilit ekrani farkli ayet).
ayet_sikligi_kareleri() {
  local gun yil saat
  gun="$(TZ=Europe/Istanbul date +%m%d)"; yil="$(TZ=Europe/Istanbul date +%Y)"
  adb shell am force-stop "$PAKET"
  rm -f /tmp/siklik.db*
  adb exec-out run-as "$PAKET" cat databases/RKStorage > /tmp/siklik.db
  if adb shell run-as "$PAKET" ls databases/RKStorage-wal >/dev/null 2>&1; then
    adb exec-out run-as "$PAKET" cat databases/RKStorage-wal > /tmp/siklik.db-wal
  fi
  adb shell run-as "$PAKET" rm -f databases/RKStorage-wal databases/RKStorage-shm databases/RKStorage-journal
  python3 -c 'import sqlite3
d=sqlite3.connect("/tmp/siklik.db"); d.execute("insert or replace into catalystLocalStorage values (?,?)",("@namaz_akisi/gunun_ayeti_siklik","1")); d.commit(); d.execute("pragma wal_checkpoint(truncate)"); d.close()'
  adb push /tmp/siklik.db /data/local/tmp/siklik.db >/dev/null
  adb shell run-as "$PAKET" cp /data/local/tmp/siklik.db databases/RKStorage
  saat_kur "${gun}1458${yil}"
  adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1 >/dev/null
  sleep 45
  adb shell input keyevent KEYCODE_HOME || true
  kilit_karesi "$1/72-ayet-siklik-1458.png"
  adb exec-out screencap -p > "$1/73-ayet-siklik-kutu-1458.png" || true
  # Uygulama oldurulur (force-stop DEGIL: o alarmlari da siler).
  adb shell am kill "$PAKET" || true
  sleep 2
  echo "ayet sikligi: am kill sonrasi pid=[$(adb shell pidof "$PAKET" | tr -d '\r' || true)]"
  for saat in 1459 1559; do
    saat_kur "${gun}${saat}${yil}"
    sleep 80
    kilit_karesi "$1/72-ayet-siklik-${saat}-sonrasi.png"
    adb exec-out screencap -p > "$1/73-ayet-siklik-kutu-${saat}-sonrasi.png" || true
  done
  adb shell dumpsys alarm | grep -A3 GUNUN_AYETI_SINIRI | head -20 || true
  saati_geri_al
}

# Dusen bildirimi panelde ceker (heads-up kapali tutuldugu icin panel acilir).
bildirim_karesi() {
  sleep 25
  adb shell cmd statusbar expand-notifications || true
  sleep 4
  adb exec-out screencap -p > "$1" || echo "UYARI: bildirim karesi alinamadi"
  adb shell cmd statusbar collapse || true
}

# Panelde tek basina kalan bildirimin kapali ve acik hali: $1 + -kapali.png / -acik.png.
kapali_acik() {
  adb shell cmd statusbar expand-notifications || true
  sleep 4
  dugum_dokun '/content-desc="(Daralt|Collapse)"/'
  kare "$1-kapali.png"
  dugum_dokun '/content-desc="(Genişlet|Expand)"/'
  kare "$1-acik.png"
}

# Soguk acilisi kaydeder ve sistemin olctugu acilis suresini yazar.
simgeden_ac() {
  sleep 2
  adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n "$PAKET/.MainActivity" | tr '\n' ' ' || true
}

acilis_kaydi() {
  adb shell am force-stop "$PAKET"
  adb shell input keyevent KEYCODE_HOME
  sleep 4
  adb shell screenrecord --time-limit 15 --bit-rate 8000000 /sdcard/acilis.mp4 &
  local kayit=$!
  simgeden_ac
  wait "$kayit" || true
  adb pull /sdcard/acilis.mp4 "$1" || true
}

# Akis oncesi cihaz hazirligi (`# hazirlik:` satiri). Sensor degerleri
# scripts/kible-emulator-pozu.js'ten — cekirdek fonksiyonlarimizla tutarli poz.
hazirlik_uygula() {
  case "$1" in
    masaustu)
      # Masaustu postur: mentese YATAY + yari acik. Fold'un ic ekraninda mentese dikeydir →
      # ekran dondurulur; Flip'te mentese zaten yatay. Yari acik = mentese acisi ~90.
      # Akis uygulamayi ACIK postürde baslatir; yari acik postür hazirlik_bitir'de, uygulama
      # calisirken verilir (WindowInfoTracker degisimi olay olarak alsin) ve kare adb ile alinir.
      adb emu sensor set hinge-angle0 180 || true
      # Ozel AVD'de (pixel_6 + config.ini menteşesi) cihaz durumu HALF_OPENED'a gecer ama
      # WindowManager Extensions'in mentese KONUMUNU okudugu kaynak (config_display_features)
      # imajda yok → FoldingFeature hic uretilmez. AOSP'nin gelistirici ayari ayni bilgiyi
      # verir ("fold-[sol,ust,sag,alt]"; durum device_state'ten gelir). Uygulama acilmadan once.
      case "$PROFIL" in
        flip) adb shell settings put global display_features "fold-[0,1320,1080,1320]" || true ;;
        katlanabilir) adb shell settings put global display_features "fold-[1104,0,1104,1840]" || true ;;
      esac
      sleep 2
      adb shell dumpsys device_state 2>/dev/null | grep -iE "state|posture" | head -8 || true
      adb shell wm size || true
      ;;
    kible-kamera*|kible-kalibrasyon)
      adb shell pm grant "$PAKET" android.permission.CAMERA || true
      # Kible taze konum ister; sabitleme her akistan once tazelenir (tablette konum gec acilir).
      adb shell cmd location set-location-enabled true >/dev/null 2>&1 || true
      adb emu geo fix 28.9784 41.0082 || true
      local poz
      poz=$(node scripts/kible-emulator-pozu.js "$1")
      echo "sensor pozu ($1): $poz"
      # Cikti: "<ivme x:y:z> <manyetik x:y:z>"
      adb emu sensor set acceleration "$(echo "$poz" | cut -d' ' -f1)" || true
      adb emu sensor set magnetic-field "$(echo "$poz" | cut -d' ' -f2)" || true
      if [ "$1" = "kible-kalibrasyon" ] || [ "$1" = "kible-kamera-25" ]; then
        # Rehberin ∞ animasyonu / yolun akan cevronlari icin animasyonlar ACIK (yoksa
        # "hareketi azalt" sayilir ve statik cizilir).
        for a in window_animation_scale transition_animation_scale animator_duration_scale; do
          adb shell settings put global "$a" 1
        done
      fi
      ;;
    tarih-*)
      # Gune bagli ekranlar (bayram, Ramazan gecesi): cihaz o gune alinir, hareket ACIK (kayit icin).
      saat_kur "${1#tarih-}"
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do
        adb shell settings put global "$a" 1
      done
      ;;
    guc-tasarrufu)
      # Sistem kosullari karesi: pil tasarrufu ACIK, sarjdan cikmis, Veri Tasarrufu ACIK
      # (Ayarlar cipi + esitleme bekleme satiri). hazirlik_bitir geri alir.
      # Pil tasarrufu sarjdayken acilamaz (sistem kapatir): once sarjdan cikar,
      # sistemin bunu islemesini bekle, sonra ac ve DOGRULA (yaris bir karede
      # tasarrufu kapali birakmisti).
      adb shell dumpsys battery unplug || true
      sleep 2
      for _ in 1 2 3 4 5; do
        adb shell settings put global low_power 1 || true
        sleep 1
        if adb shell dumpsys power | grep -qiE "mLowPowerModeEnabled=true|Battery saver: *ON|mBatterySaverEnabled=true"; then break; fi
      done
      adb shell cmd netpolicy set restrict-background true || true
      echo "sistem durumu: low_power=$(adb shell settings get global low_power | tr -d '
') $(adb shell dumpsys power | grep -iE 'mIsPowered|LowPowerMode' | tr -d '
' | tr '
' ' ')"
      ;;
    izinsiz)
      # Izin karti akislari: izinler geri alinir, "bir daha sorma" izi silinir (telefon pencereyi yeniden acabilsin).
      for a in POST_NOTIFICATIONS ACCESS_BACKGROUND_LOCATION ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION CAMERA READ_CALENDAR WRITE_CALENDAR; do
        adb shell pm revoke "$PAKET" "android.permission.$a" >/dev/null 2>&1 || true
        adb shell pm clear-permission-flags "$PAKET" "android.permission.$a" user-set user-fixed >/dev/null 2>&1 || true
      done
      adb shell cmd notification disallow_dnd "$PAKET" || true
      # Onceki akisin actigi ayar sayfasi yiginda kalmasin ("geri" uygulamaya donsun).
      adb shell am force-stop com.android.settings || true
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do
        adb shell settings put global "$a" 1
      done
      ;;
    animasyon-acik)
      # Hareketin kendisi kanit (ekran kaydi): emulator-runner animasyonlari kapatir,
      # Reanimated bunu "hareketi azalt" sayar. Kayit suresince acilir, hazirlik_bitir kapatir.
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do
        adb shell settings put global "$a" 1
      done
      ;;
    dunya-kl|dunya-kl-video)
      # Dunya konumu kareleri: cihaz Kuala Lumpur saatinde (yoksa vakitler Istanbul saatiyle
      # gosterilir; imsak gece yarisina duser). `-video`: kart gecisi icin animasyonlar ACIK
      # (kayit akistaki startRecording'le). hazirlik_bitir geri alir.
      adb shell cmd alarm set-timezone Asia/Kuala_Lumpur >/dev/null 2>&1 \
        || adb shell service call alarm 3 s16 Asia/Kuala_Lumpur >/dev/null 2>&1 || true
      echo "saat dilimi: $(adb shell getprop persist.sys.timezone | tr -d '\r')"
      if [ "$1" = "dunya-kl-video" ]; then
        # Kayit akistaki Maestro startRecording ile (kart gorununce baslar); burada yalniz
        # animasyonlar ACIK, yoksa kart gecisi "hareketi azalt" sayilip atlanir.
        for a in window_animation_scale transition_animation_scale animator_duration_scale; do
          adb shell settings put global "$a" 1
        done
      fi
      ;;
    dunya-baku)
      # Azerbaycan karti: cihaz Baki saatinde (vakitler yerel saatle).
      adb shell cmd alarm set-timezone Asia/Baku >/dev/null 2>&1 \
        || adb shell service call alarm 3 s16 Asia/Baku >/dev/null 2>&1 || true
      ;;
    sabah|gece-sorusu|gece-kildim|gece-uzaktan)
      # Sabah sorusu ogle girince kapanir: saat bugunun 09:30'una alinir. hazirlik_bitir geri alir.
      saat_kur "$(TZ=Europe/Istanbul date +%m%d0930%Y)"
      ;;
    koc-ani)
      # Koc tohumlari (`koc*`) kendi oneri gunune gore yazilir (`kocGunu`); uygulama plani o sabah kurar.
      saat_kur "$(TZ=Europe/Istanbul node -e 'const g=require("./scripts/ozellik-tohum-verisi").kocGunu(process.argv[1]),i=(n)=>String(n).padStart(2,"0");console.log(i(g.getMonth()+1)+i(g.getDate())+"0830"+g.getFullYear())' "$varyant")"
      ;;
    sahur-ani|sehir-ani|kolay-yollar) ;;
    rekat-ani)
      adb emu sensor set proximity 1 || true
      saat_kur "$(aksam_ani 0 3)"
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global "$a" 1; done
      ;;
    mescit-ani)
      # Hafta ici ogle vakti: tanitilan yerde durum hemen acilir.
      saat_kur 010613252027
      adb emu sensor set pressure 1013.25
      ;;
    gunun-ayeti-cihaz|ayet-ikisi|ayet-bilgi)
      # Kilit ekrani karesi icin tus kilidi (kaydirma) acik olmali; emulator imajinda kapali olabilir.
      adb shell locksettings set-disabled false >/dev/null 2>&1 || true
      ;;
    latin-klavye)
      # Maestro inputText/pasteText tus olayi gonderir; cihaz dilinin klavyesi (Korece) Latin
      # harfleri kendi yazisina cevirir ("Kuala" → "ㅏㅕ밈"). Klavye kapatilir, tuslar dogrudan alana gider.
      # YALNIZ varsayilan klavye kapanir; sistem sesli yazmaya gecer (57'nin altinda paneli gorunur,
      # tuslari cevirmez). Hepsi kapatilirsa sistem Gboard'u kendiliginden geri acar (yasandi).
      ESKI_KLAVYE=$(adb shell settings get secure default_input_method | tr -d '\r')
      adb shell ime disable "$ESKI_KLAVYE" >/dev/null 2>&1 || true
      echo "klavye kapatildi: $ESKI_KLAVYE"
      ;;
    # Ikindi suruyor, aksam doguda: kutunun asil ani. Is hazirlik_bitir'de.
    dunya-kutu) saat_kur "$(TZ=Europe/Istanbul date +%m%d)1640$(TZ=Europe/Istanbul date +%Y)" ;;
    ilk-acilis)
      # Kurulumda tema secimi yoktur, telefonunki gecerlidir.
      adb shell cmd uimode night "$([ "${tema:-}" = koyu ] && echo yes || echo no)" >/dev/null || true
      # Tertemiz kurulum: veri + izinler silinir, JS dev mode tercihi yeniden yazilir.
      adb shell pm clear "$PAKET" >/dev/null || true
      adb shell run-as "$PAKET" mkdir -p shared_prefs
      adb shell run-as "$PAKET" cp /data/local/tmp/tercihler.xml "shared_prefs/${PAKET}_preferences.xml"
      ;;
    kapanma)
      # Gercek kapanma: uygulama acikken coker; sonraki acilista soru karti cikar.
      adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 || true
      sleep 45
      adb shell am crash "$PAKET" || true
      sleep 5
      ;;
    bildirim-kartlari) ;; # is hazirlik_bitir'de: uygulama bir kez acildiktan sonra
    *) echo "UYARI: bilinmeyen hazirlik $1" ;;
  esac
}

# Akis sonrasi: hazirligin actigi seyleri geri al (animasyon olcegi, ekran kaydi).
hazirlik_bitir() {
  case "$1" in
    ilk-acilis)
      # Acilisin gercek hali yayin derlemesinde gorulur (debug JS'i Metro'dan bekler, zamanlama yaniltir).
      # Bu dal bir kez derlenir; yalniz x86_64 (yayimdaki APK arm tasir, emulatorde acilmaz).
      local yayin=/tmp/dal-yayin.apk k="$CIKIS/${PROFIL}-$2" a olcek
      if [ ! -f "$yayin" ]; then
        (cd android && timeout 45m ./gradlew assembleRelease -PreactNativeArchitectures=x86_64 --no-daemon -q \
          "-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g" -Dkotlin.daemon.jvmargs=-Xmx2g) || { echo "UYARI: yayin derlemesi olmadi"; return 0; }
        cp "$(find android/app/build/outputs/apk/release -name '*.apk' | head -1)" "$yayin"
      fi
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global "$a" 1; done
      adb uninstall "$PAKET" >/dev/null || true
      adb install "$yayin"
      # Buyuk yaziyla ve normal yaziyla kurulum bastan sona kaydedilir, sonra siradan acilislar.
      for olcek in 2.0 1.0; do
        adb shell settings put system font_scale "$olcek"
        adb shell pm clear "$PAKET" >/dev/null || true
        adb shell screenrecord --time-limit 120 --bit-rate 8000000 /sdcard/kurulum.mp4 &
        a=$!
        simgeden_ac
        maestro test -e ACIK=1 scripts/maestro/ozellik/99-kurulum.yaml || echo "UYARI: yayin derlemesinde kurulum bitmedi ($olcek)"
        sleep 3; adb shell pkill -INT screenrecord || true; wait "$a" || true
        adb pull /sdcard/kurulum.mp4 "$k/99-kurulum-yazi-$olcek.mp4" || true
      done
      acilis_kaydi "$k/99-acilis-sonraki.mp4"
      acilis_kaydi "$k/99-acilis-sonraki-2.mp4"
      # Her vaktin seccadesi ayri renktedir (yarin: gun icinde geri gidilmez).
      for a in imsak:0700 ogle:1315 ikindi:1540 aksam:1800 yatsi:2000; do
        saat_kur "$(TZ=Europe/Istanbul date -d tomorrow +%m%d)${a#*:}$(TZ=Europe/Istanbul date -d tomorrow +%Y)"
        acilis_kaydi "$k/99-vakit-${a%%:*}.mp4"
      done
      saati_geri_al
      # Konumla kurulum: izin once reddedilir, sonra verilir; seccade elle serilir, telefon donerken kiblede kalir.
      adb shell pm clear "$PAKET" >/dev/null || true
      adb emu sensor set acceleration 0:0:9.81 || true
      # Uygulamanin istedigi ag konumu emulatorde gelmez: sahte saglayici Ankara'yi verir.
      adb shell appops set com.android.shell android:mock_location allow || true
      for a in gps network; do
        adb shell su 2000 cmd location providers add-test-provider "$a" || true
        adb shell su 2000 cmd location providers set-test-provider-enabled "$a" true || true
      done
      ( while :; do for s in gps network; do adb shell su 2000 cmd location providers set-test-provider-location "$s" --location 39.92,32.85 --accuracy 20 >/dev/null 2>&1 || true; done; sleep 1; done ) &
      local konum=$!
      adb shell screenrecord --time-limit 170 --bit-rate 8000000 /sdcard/kurulum.mp4 &
      a=$!
      simgeden_ac
      maestro test -e ADIM=1 scripts/maestro/kurulum-konum.yaml || echo "UYARI: konumla kurulum bitmedi (1)"
      for olcek in $(seq 0 12 180) $(seq 168 -12 120); do
        adb emu sensor set magnetic-field "$(node -p "const h=$olcek*Math.PI/180;[-26*Math.sin(h),26*Math.cos(h),-39].map(s=>s.toFixed(2)).join(':')")" || true
      done
      sleep 2
      adb exec-out screencap -p > "$k/99-kurulum-4b-kible-donunce.png" || true
      maestro test -e ADIM=2 scripts/maestro/kurulum-konum.yaml || echo "UYARI: konumla kurulum bitmedi (2)"
      adb exec-out screencap -p > "$k/99-kurulum-5-simdi-degil.png" || true
      kill "$konum" || true
      adb shell pkill -INT screenrecord || true; wait "$a" || true
      adb pull /sdcard/kurulum.mp4 "$k/99-kurulum-konumla.mp4" || true
      for a in gps network; do adb shell su 2000 cmd location providers remove-test-provider "$a" || true; done
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global "$a" 0; done
      # Debug surumu geri kur ki sonraki tema/akis yeniden tohumlanabilsin.
      adb uninstall "$PAKET" >/dev/null || true
      adb install -r "$APK"
      adb shell run-as "$PAKET" mkdir -p shared_prefs databases
      adb shell run-as "$PAKET" cp /data/local/tmp/tercihler.xml "shared_prefs/${PAKET}_preferences.xml"
      adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1 >/dev/null
      sleep 30
      ;;
    masaustu)
      adb emu sensor set hinge-angle0 90 || adb emu posture 2 || true
      sleep 6
      adb shell dumpsys device_state 2>/dev/null | grep -E "mCommittedState" | head -2 || true
      adb shell dumpsys window 2>/dev/null | grep -iE "displayfeature|fold|hinge" | head -10 || true
      # Tani: WindowManager Extensions kutuphanesi imajda var mi, mentese ozelligi hangi
      # kaynaktan geliyor (FoldingFeature uygulamaya buradan ulasir).
      echo "--- window extensions ---"
      adb shell "ls /system_ext/framework /system/framework /vendor/framework 2>/dev/null | grep -i window" || true
      adb shell "pm list libraries | grep -i window" || true
      adb shell "getprop | grep -iE 'fold|hinge|display_feature|device_state|wm.extensions'" || true
      adb shell "settings get global display_features" || true
      # Uygulama surecinde WindowManager Extensions / modul uyarilari (FoldingFeature geldi mi?).
      echo "--- logcat (window/katlanma) ---"
      adb logcat -d 2>/dev/null | grep -iE "KatlanmaPosturu|WindowExtensions|ExtensionsUtil|WindowLayoutComponent|FoldingFeature|DeviceStateManagerFoldingFeature|RawFoldingFeature|androidx.window" | tail -40 || true
      adb exec-out screencap -p > "$CIKIS/${PROFIL}-$2/46-katlanabilir-masaustu.png" || true
      adb emu sensor set hinge-angle0 180 || true
      adb shell settings delete global display_features || true
      ;;
    bildirim-kartlari)
      bash scripts/android-bildirim-kartlari.sh "$PAKET" "$CIKIS/${PROFIL}-$2/bildirim" "$2" || echo "UYARI: bildirim kartlari cekilemedi"
      ;;
    izinsiz)
      # Uygulamanin actigi ayar sayfasinin kimligi (Rahatsiz Etmeyin'in kendi sayfasi acildi mi?).
      adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity" || true
      for a in POST_NOTIFICATIONS ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION ACCESS_BACKGROUND_LOCATION; do
        adb shell pm grant "$PAKET" "android.permission.$a" || true
      done
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do
        adb shell settings put global "$a" 0
      done
      ;;
    animasyon-acik)
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do
        adb shell settings put global "$a" 0
      done
      ;;
    dunya-kl|dunya-kl-video)
      if [ "$1" = "dunya-kl-video" ]; then
        for a in window_animation_scale transition_animation_scale animator_duration_scale; do
          adb shell settings put global "$a" 0
        done
      fi
      adb shell cmd alarm set-timezone Europe/Istanbul >/dev/null 2>&1 \
        || adb shell service call alarm 3 s16 Europe/Istanbul >/dev/null 2>&1 || true
      ;;
    tarih-*)
      # Arefe akisi: saat vaktin hemen oncesine, sonra vaktine atlatilir; kurulan bildirim gercekten duser.
      # Arada panel bosaltilir ki yalniz vaktin bildirimi kalsin; sonra bildirim acilir.
      if [ "$1" = "tarih-051511002027" ]; then
        for an in ogle:051513032027:051513072027 yatsi:051522002027:051522072027; do
          saat_kur "$(echo "$an" | cut -d: -f2)"
          sleep 25
          adb shell service call notification 1 >/dev/null 2>&1 || true
          saat_kur "$(echo "$an" | cut -d: -f3)"
          sleep 25
          adb shell cmd statusbar expand-notifications || true
          sleep 4
          for _ in 1 2; do dugum_dokun '/content-desc="(Genişlet|Expand)"/'; done
          adb exec-out screencap -p > "$CIKIS/${PROFIL}-$2/102-bildirim-${an%%:*}.png" || true
          adb shell cmd statusbar collapse || true
        done
      fi
      if [ "$1" = "tarih-122513142026" ] && [ "$2" != koyu ]; then
        bash scripts/android-hutbe-telefon.sh "$PAKET" "$CIKIS/${PROFIL}-$2" || echo "UYARI: hutbede telefon hatirlatmasi beklendigi gibi degil"
      fi
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do
        adb shell settings put global "$a" 0
      done
      saati_geri_al
      ;;
    dunya-baku)
      adb shell cmd alarm set-timezone Europe/Istanbul >/dev/null 2>&1 \
        || adb shell service call alarm 3 s16 Europe/Istanbul >/dev/null 2>&1 || true
      ;;
    sabah) saati_geri_al ;;
    kolay-yollar)
      if [ "$2" != koyu ]; then
        bash scripts/android-kolay-yollar.sh "$PAKET" "$CIKIS/${PROFIL}-$2" "$APK" || echo "UYARI: kolay yollar beklendigi gibi degil"
      fi
      saati_geri_al
      ;;
    rekat-ani)
      # Uygulamanin kendi ekrani onde, sayma "cebe" bekliyor. 1) Iki rekatta cepten cikar: yarim, sorulur.
      local r="$CIKIS/${PROFIL}-$2/39-rekat"
      node scripts/rekat-emulator-besle.js cep-3-2 "$r-yarim" --son 45 --cep || echo "UYARI: rekat kaydi oynatilamadi"
      kare "$r-yarim-sayfa.png"
      adb shell cmd statusbar expand-notifications || true
      sleep 4
      kare "$r-yarim-soru.png"
      adb shell cmd statusbar collapse || true
      adb shell service call notification 1 >/dev/null 2>&1 || true
      sleep 2
      dugum_dokun '/(text|content-desc)="(Kapat|Close)"/'
      sleep 2
      # Sahnenin ornegi: titresim secildikce bir kez oynar.
      adb shell screenrecord --time-limit 14 --bit-rate 6000000 /sdcard/rekat-ornek.mp4 &
      local ornek=$!
      sleep 1
      dugum_dokun '/(text|content-desc)="(Yalnız fazla rekâtta|Only for an extra rakat)"/'
      sleep 5
      dugum_dokun '/(text|content-desc)="(Her rekâtta|In every rakat)"/'
      wait "$ornek" 2>/dev/null || true
      adb pull /sdcard/rekat-ornek.mp4 "$CIKIS/rekat-ornek-$2.mp4" >/dev/null 2>&1 || echo "UYARI: ornek videosu alinamadi"
      # 2) Aksamin farzi ve sunneti bastan sona, ekran kaydiyla.
      dugum_dokun '/(text|content-desc)="(Rekât say|Count rakats)"/'
      adb shell screenrecord --time-limit 170 --bit-rate 3000000 /sdcard/rekat.mp4 &
      local kayit=$!
      node scripts/rekat-emulator-besle.js cep-3-2 "$r-tam" --cep || echo "UYARI: rekat kaydi oynatilamadi"
      sleep 4
      adb shell pkill -INT screenrecord || true
      wait "$kayit" 2>/dev/null || true
      adb pull /sdcard/rekat.mp4 "$CIKIS/rekat-$2.mp4" >/dev/null 2>&1 || echo "UYARI: rekat videosu alinamadi"
      kare "$r-tam-sayfa.png"
      adb shell cmd statusbar expand-notifications || true
      sleep 4
      kare "$r-tam-bildirim.png"
      adb shell cmd statusbar collapse || true
      adb shell service call notification 1 >/dev/null 2>&1 || true
      # Dar telefon (320 dp); ekran bundan sonra kapatildigi icin gezinme kaybi onemsiz.
      adb shell wm density 540 || true
      sleep 5
      kare "$r-dar.png"
      adb shell wm density reset || true
      # 3) Ertesi aksam: uygulama kapali, alisilan saat gelir; kisi hicbir seye dokunmaz.
      adb shell input keyevent KEYCODE_HOME || true
      sleep 3
      adb shell am kill "$PAKET" || true
      echo "rekat: kapali surec=[$(adb shell pidof "$PAKET" | tr -d '\r' || true)]"
      saat_kur "$(aksam_ani 1 34)"
      sleep 20
      adb shell service call notification 1 >/dev/null 2>&1 || true
      adb shell dumpsys activity services "$PAKET" | grep -iE "Rekat|isForeground" | head -6 || true
      adb shell cmd statusbar expand-notifications || true
      sleep 3
      kare "$r-oto-bekliyor.png"
      node scripts/rekat-emulator-besle.js cep-3-2 "$r-oto" --cep || echo "UYARI: rekat kaydi oynatilamadi"
      kare "$r-oto-bitti.png"
      adb shell cmd statusbar collapse || true
      # Kanit: titresim gecmisi ve isaretlenen kayitlar.
      adb shell dumpsys vibrator_manager | grep -iE "namazakisi" | tail -60 > "$r-titresim.txt" || true
      sleep 20
      for ek in "" -wal -shm; do adb exec-out run-as "$PAKET" cat "databases/RKStorage$ek" > "/tmp/rekat.db$ek" 2>/dev/null || true; done
      python3 -c 'import sqlite3
for s in sqlite3.connect("/tmp/rekat.db").execute("select key,substr(value,-700) from catalystLocalStorage where key like \"namaz_gun_%\" and key in (select key from catalystLocalStorage where key like \"namaz_gun_%\" order by key desc limit 2) or key=\"@namaz_akisi/kildim_izi\""): print(*s)' > "$r-kayit.txt" 2>&1 || true
      cat "$r-kayit.txt" "$r-titresim.txt"
      adb logcat -d 2>/dev/null | grep -E " Rekat *:|FATAL|ForegroundService" | tail -20 || true
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global "$a" 0; done
      saati_geri_al
      ;;
    dunya-kutu)
      [ "$2" = koyu ] || bash scripts/android-dunya-kutu.sh "$CIKIS/${PROFIL}-$2" || echo "UYARI: dunya kutulari cekilemedi"
      saati_geri_al
      ;;
    koc-ani)
      # Bildirimin ani uygulamanin kendi kaydindan okunur; saat oraya atlatilir ve GERCEK bildirim duser.
      local ek an
      for ek in "" -wal -shm; do adb exec-out run-as "$PAKET" cat "databases/RKStorage$ek" > "/tmp/koc.db$ek" 2>/dev/null || true; done
      an=$(node -e 'const{DatabaseSync:D}=require("node:sqlite");const r=new D("/tmp/koc.db").prepare("SELECT value FROM catalystLocalStorage WHERE key=?").get("@namaz_akisi/koc_onerileri");const p=r&&JSON.parse(r.value).planli;if(p)console.log(p.anMs/1000|0)' 2>/dev/null || true)
      # Yoklama oneri degildir, vaktin ilk hatirlatmasidir: ani tohumdan bellidir.
      if [ "$varyant" = kocyoklama ]; then an=$(TZ=Europe/Istanbul node -p 'require("./scripts/ozellik-tohum-verisi").kocYoklamaAni()/1000|0'); fi
      if [ -z "$an" ]; then echo "koc: planli bildirim yok ($varyant)"; saati_geri_al; return; fi
      echo "koc: $varyant bildirimi $(TZ=Europe/Istanbul date -d "@$an")"
      saat_kur "$(TZ=Europe/Istanbul date -d "@$((an - 60))" +%m%d%H%M%Y)"
      sleep 15
      adb shell service call notification 1 >/dev/null 2>&1 || true
      saat_kur "$(TZ=Europe/Istanbul date -d "@$((an + 60))" +%m%d%H%M%Y)"
      sleep 25
      kapali_acik "$CIKIS/${PROFIL}-$2/38-$varyant"
      if [ "$varyant" = kockildim ] || [ "$varyant" = kocyoklama ]; then
        dugum_dokun '/text="[^"]*(Kıldım|I.ve prayed)"/i'
        kare "$CIKIS/${PROFIL}-$2/38-$varyant-kildim.png" # tesekkur bes saniye durur
        sleep 15
        kare "$CIKIS/${PROFIL}-$2/38-$varyant-kildim-sonra.png"
        adb shell cmd statusbar collapse || true
      else
        dugum_dokun '/text="[^"]*(kaldırayım|söyleyeyim|ekleyelim|bitiyor|sabah kolay|sende kalsın|wake you|Shall|ends earlier|easier Fajr|your mornings)[^"]*"/i'
        sleep 25
        dugum_dokun '/text="Sonra"/' # guncelleme onerisi sahneyi ortmesin
        kare "$CIKIS/${PROFIL}-$2/38-$varyant-pencere.png"
        dugum_dokun '/resource-id="koc-birincil"/'
        sleep 3
        kare "$CIKIS/${PROFIL}-$2/38-$varyant-kuruldu.png"
        adb shell input keyevent KEYCODE_HOME || true
      fi
      saati_geri_al
      ;;
    mescit-ani)
      if [ "$2" != koyu ]; then
        bash scripts/android-mescit-ani.sh "$PAKET" "$CIKIS/${PROFIL}-$2" 010615452027 || echo "UYARI: hassas algilama beklendigi gibi degil"
      fi
      saati_geri_al
      ;;
    sahur-ani)
      # Once hemen oncesine: atlanan gunun bildirimleri duser ve silinir, panelde yalniz sahur kalir.
      saat_kur "$(yarinin_imsagi 62)"
      sleep 20
      adb shell service call notification 1 >/dev/null 2>&1 || true
      saat_kur "$(yarinin_imsagi 59)"
      sleep 25
      kapali_acik "$CIKIS/${PROFIL}-$2/36-sahur"
      dugum_dokun '/text="Nasıl kılınır"/i'
      sleep 45
      dugum_dokun '/text="Sonra"/' # guncelleme onerisi sahneyi ortmesin
      sleep 3
      kare "$CIKIS/${PROFIL}-$2/36-teheccud-rehberi.png"
      adb shell input keyevent KEYCODE_HOME || true
      saat_kur "$(yarinin_imsagi 2)"
      sleep 20
      adb shell service call notification 1 >/dev/null 2>&1 || true
      saat_kur "$(yarinin_imsagi -1)"
      sleep 25
      kapali_acik "$CIKIS/${PROFIL}-$2/36-sabah"
      adb shell cmd statusbar collapse || true
      saat_kur "$(TZ=Europe/Istanbul date +%m%d%H%M%Y)"
      ;;
    sehir-ani)
      adb shell service call notification 1 >/dev/null 2>&1 || true
      for _ in 1 2 3; do adb emu geo fix 41.2679 39.9043 || true; sleep 5; done
      # Emulator bolge cikisini uretmez: bolge kaydi silinip (yeniden baslatilan telefondaki gibi) 15 dk'lik
      # arka plan gorevi elle baslatilir; gorev bolgeyi onarirken taze konumu gorur. Kapali alici `adb root` ister.
      adb root >/dev/null 2>&1 || true
      adb wait-for-device
      adb reverse tcp:8081 tcp:8081 || true
      adb shell am force-stop "$PAKET"
      adb shell run-as "$PAKET" sed -i s/KONUM_GEOFENCE_GOREVI/SILINEN_BOLGE/g shared_prefs/TaskManagerModule.xml || true
      # Arka planda konum istegi saatte birkac kez cevaplanir; tur beklemesin.
      adb shell settings put global location_background_throttle_package_whitelist "$PAKET" || true
      adb shell settings put global location_background_throttle_interval_ms 0 || true
      adb shell "am broadcast --include-stopped-packages -n $PAKET/expo.modules.taskmanager.TaskBroadcastReceiver -a expo.modules.taskManager.TaskBroadcastReceiver -d 'app://gorev?appId=$PAKET&taskName=BILDIRIM_YENILEME_GOREVI'" || true
      # Uygulama dusuk dogruluk ister, emulatorde GPS bunun icin calismaz: konum deneme saglayicisindan verilir.
      adb shell appops set com.android.shell android:mock_location allow || true
      local saglayici
      for saglayici in gps network; do
        adb shell su 2000 cmd location providers add-test-provider "$saglayici" || true
        adb shell su 2000 cmd location providers set-test-provider-enabled "$saglayici" true || true
      done
      for _ in $(seq 1 24); do
        for saglayici in gps network; do
          adb shell su 2000 cmd location providers set-test-provider-location "$saglayici" --location 39.9043,41.2679 --accuracy 20 || true
        done
        sleep 5
      done 2>&1 | sort | uniq -c
      adb shell dumpsys location | grep -iE "last location|$PAKET" | head -30 || true
      kapali_acik "$CIKIS/${PROFIL}-$2/37-sehir"
      adb shell cmd statusbar collapse || true
      adb logcat -d 2>/dev/null | grep -iE "KonumTakip|KonumBildirim|ArkaplanGorev|TaskService" | tail -40 || true
      for saglayici in gps network; do
        adb shell su 2000 cmd location providers remove-test-provider "$saglayici" || true
      done
      adb emu geo fix 28.9784 41.0082 || true
      ;;
    gece-sorusu)
      # Akis uygulamayi 09:30'da acip plani kurdu; saat ileri alininca GERCEK bildirimler duser.
      # Gunun uyarilari once 23:05'te dusurulup temizlenir, geriye gece sorusu kalir.
      adb shell input keyevent KEYCODE_HOME || true
      saat_kur "$(TZ=Europe/Istanbul date +%m%d2305%Y)"
      sleep 20
      adb shell service call notification 1 >/dev/null 2>&1 || true
      saat_kur "$(TZ=Europe/Istanbul date +%m%d2350%Y)"
      bildirim_karesi "$CIKIS/${PROFIL}-$2/32-bildirim-gece.png"
      saat_kur "$(TZ=Europe/Istanbul date -d tomorrow +%m%d0622%Y)"
      bildirim_karesi "$CIKIS/${PROFIL}-$2/32-bildirim-gun-sonu.png"
      saati_geri_al
      ;;
    gece-kildim|gece-uzaktan)
      EK=$([ "$1" = gece-uzaktan ] && echo 34-uzaktan || echo 34)
      # Surec oldurulur (`am kill`; `force-stop` alarmlari da silerdi), sonra bildirimdeki dugmeye basilir.
      adb shell input keyevent KEYCODE_HOME || true
      saat_kur "$(TZ=Europe/Istanbul date +%m%d2305%Y)"
      sleep 20
      adb shell service call notification 1 >/dev/null 2>&1 || true
      adb shell am kill "$PAKET" || true
      saat_kur "$(TZ=Europe/Istanbul date +%m%d2350%Y)"
      bildirim_karesi "$CIKIS/${PROFIL}-$2/$EK-once.png"
      adb shell am kill "$PAKET" || true
      sleep 2
      echo "basmadan once surec: $(adb shell pidof "$PAKET" || echo yok)"
      if [ "$1" = gece-uzaktan ]; then
        # Saat ya da bilgisayar gibi: ekrandaki karta degil, bildirimin kendi dugmesine basilir.
        adb shell am broadcast --include-stopped-packages -n "$PAKET/com.furkanisikay.namazakisi.onizleme.KartOnizlemeAlici" --es uzaktanBas Kıldım || true
      else
        adb shell cmd statusbar expand-notifications || true
        sleep 4
        adb shell uiautomator dump /sdcard/panel.xml >/dev/null 2>&1 || true
        adb pull /sdcard/panel.xml /tmp/panel.xml >/dev/null 2>&1 || true
        yer=$(node -e 'const s=require("fs").readFileSync("/tmp/panel.xml","utf8");const d=(s.match(/<node [^>]*>/g)||[]).find(x=>/text="[^"]*Kıldım"/.test(x));const b=d&&d.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);if(b)console.log((+b[1]+ +b[3])/2|0,(+b[2]+ +b[4])/2|0)' || true)
        if [ -n "$yer" ]; then adb shell input tap $yer; else echo "UYARI: Kıldım dugmesi bulunamadi"; fi
      fi
      sleep 20
      adb exec-out screencap -p > "$CIKIS/${PROFIL}-$2/$EK-basinca.png" || true
      adb shell cmd statusbar collapse || true
      # Uygulama acilmadan once kayit: yalniz namaz gunleri.
      adb exec-out run-as "$PAKET" cat databases/RKStorage > /tmp/rk.db || true
      adb exec-out run-as "$PAKET" cat databases/RKStorage-wal > /tmp/rk.db-wal 2>/dev/null || true
      python3 -c 'import sqlite3
for s in sqlite3.connect("/tmp/rk.db").execute("select key,value from catalystLocalStorage where key like \"namaz_gun_%\" order by key desc limit 2"): print(*s)' > "$CIKIS/${PROFIL}-$2/$EK-kayit.txt" 2>&1 || true
      cat "$CIKIS/${PROFIL}-$2/$EK-kayit.txt"
      saat_kur "$(TZ=Europe/Istanbul date -d tomorrow +%m%d0930%Y)"
      adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 || true
      sleep 30
      adb exec-out screencap -p > "$CIKIS/${PROFIL}-$2/$EK-ertesi-sabah.png" || true
      saati_geri_al
      ;;
    latin-klavye)
      adb shell ime enable "$ESKI_KLAVYE" >/dev/null 2>&1 || true
      adb shell ime set "$ESKI_KLAVYE" >/dev/null 2>&1 || true
      ;;
    ayet-ikisi) kilit_karesi "$CIKIS/${PROFIL}-$2/79a-ikisi-kilit.png" ;;
    ayet-bilgi) kilit_karesi "$CIKIS/${PROFIL}-$2/82-bilgi-kilit.png" ;;
    gunun-ayeti-cihaz)
      kilit_karesi "$CIKIS/${PROFIL}-$2/66-gunun-ayeti-kilit.png"
      duvar_an_kareleri "$CIKIS/${PROFIL}-$2"
      ayet_sikligi_kareleri "$CIKIS/${PROFIL}-$2"
      ;;
    guc-tasarrufu)
      adb shell settings put global low_power 0 || true
      adb shell cmd netpolicy set restrict-background false || true
      adb shell dumpsys battery reset || true
      ;;
    kible-kamera-25)
      # Akis kamera gorunumunde biter: yolun akisi 8 sn (artifact: kible-yolu-<tema>.mp4).
      adb shell rm -f /sdcard/kible-yolu.mp4 || true
      adb shell screenrecord --time-limit 8 --bit-rate 4000000 /sdcard/kible-yolu.mp4 || true
      sleep 1
      adb pull /sdcard/kible-yolu.mp4 "$CIKIS/kible-yolu-${2}.mp4" >/dev/null 2>&1 || echo "UYARI: yol videosu alinamadi"
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do
        adb shell settings put global "$a" 0
      done
      ;;
    kible-kalibrasyon)
      # Akis rehber acikken biter (kamera gorunumu): 12 sn'lik video (artifact:
      # kalibrasyon-<tema>.mp4). Uygulamanin acilisi uzun suruyor; kayit bu yuzden SONDA.
      adb shell rm -f /sdcard/kalibrasyon.mp4 || true
      adb shell screenrecord --time-limit 12 --bit-rate 4000000 /sdcard/kalibrasyon.mp4 || true
      sleep 1
      adb pull /sdcard/kalibrasyon.mp4 "$CIKIS/kalibrasyon-${2}.mp4" >/dev/null 2>&1 || echo "UYARI: kalibrasyon videosu alinamadi"
      for a in window_animation_scale transition_animation_scale animator_duration_scale; do
        adb shell settings put global "$a" 0
      done
      ;;
  esac
}

# PERFORMANS_OLCUMU=1: Ilerleme sekmesinde kaydirma sirasinda kare suresi olcumu.
# DIKKAT: emulator-runner `disable-animations: true` ile animator olcegini 0 yapar →
# Reanimated useReducedMotion() true doner ve gok panelinin sonsuz animasyonlari HIC
# kurulmaz; takilma bu kosulda olusmaz. Olcum suresince olcekler 1'e alinir.
performans_olc() {
  local tema="${TEMALAR[0]}" ozet="$CIKIS/performans-ozet.md"
  for a in window_animation_scale transition_animation_scale animator_duration_scale; do
    adb shell settings put global "$a" 1
  done
  tohumla ozellik "$tema"
  maestro test scripts/maestro/performans/ilerleme-ac.yaml || echo "UYARI: ilerleme-ac tamamlanamadi"
  # 0) Acilista: sayfa acilir acilmaz (gok paneli acilis koreografisi surerken) kaydirma —
  # kullanicinin "yuklenirken kaydirinca takiliyor" dedigi an.
  local boyut0 w0 h0
  boyut0=$(adb shell wm size | sed -n 's/.*: *\([0-9]*x[0-9]*\).*/\1/p' | tail -1)
  w0=${boyut0%x*}; h0=${boyut0#*x}
  adb shell dumpsys gfxinfo "$PAKET" reset >/dev/null
  for i in 1 2 3; do
    adb shell input swipe "$((w0 / 2))" "$((h0 * 3 / 4))" "$((w0 / 2))" "$((h0 / 3))" 300
    adb shell input swipe "$((w0 / 2))" "$((h0 / 3))" "$((w0 / 2))" "$((h0 * 3 / 4))" 300
  done
  adb shell dumpsys gfxinfo "$PAKET" framestats > "$CIKIS/performans-ilerleme-acilista.txt"
  sleep 24   # acilis koreografisi + tek nefeslik nabiz/parilti bitsin (sonlu; bosta sifir hareket)
  local boyut w h
  boyut=$(adb shell wm size | sed -n 's/.*: *\([0-9]*x[0-9]*\).*/\1/p' | tail -1)
  w=${boyut%x*}; h=${boyut#*x}
  local x=$((w / 2)) alt=$((h * 3 / 4)) ust=$((h / 3))
  # 1) Bosta: 10 sn hic dokunmadan (surekli animasyonlarin maliyeti).
  adb shell dumpsys gfxinfo "$PAKET" reset >/dev/null
  sleep 10
  adb shell dumpsys gfxinfo "$PAKET" > "$CIKIS/performans-ilerleme-bosta.txt"
  # 2) Kaydirma: 12 asagi/yukari surukleme, gok paneli ekrana girip cikar.
  adb shell dumpsys gfxinfo "$PAKET" reset >/dev/null
  for i in $(seq 1 12); do
    adb shell input swipe "$x" "$alt" "$x" "$ust" 400
    sleep 0.4
    adb shell input swipe "$x" "$ust" "$x" "$alt" 400
    sleep 0.4
  done
  adb shell dumpsys gfxinfo "$PAKET" framestats > "$CIKIS/performans-ilerleme-kaydirma.txt"
  # 3) Geri donus: 6 kez Ayarlar -> Ilerleme, her donuste hemen kaydirma.
  adb shell dumpsys gfxinfo "$PAKET" reset >/dev/null
  local t0=$(date +%s)
  maestro test scripts/maestro/performans/ilerleme-geri-donus.yaml || echo "UYARI: ilerleme-geri-donus tamamlanamadi"
  echo "Sure: $(( $(date +%s) - t0 )) sn" > "$CIKIS/performans-ilerleme-donus-sure.txt"
  adb shell dumpsys gfxinfo "$PAKET" framestats > "$CIKIS/performans-ilerleme-donus.txt"
  # Ayni akisin ekran kaydi (olcumden ayri: kayit kare suresini etkiler).
  adb shell screenrecord --time-limit 90 /sdcard/ilerleme-donus.mp4 &
  local kayit=$!
  sleep 1
  maestro test scripts/maestro/performans/ilerleme-geri-donus.yaml || true
  sleep 1
  adb shell pkill -INT screenrecord || true
  wait "$kayit" 2>/dev/null || true
  sleep 2
  adb pull /sdcard/ilerleme-donus.mp4 "$CIKIS/performans-ilerleme-donus.mp4" || true
  {
    echo "### Ilerleme performansi (gfxinfo, $(git rev-parse --short HEAD))"
    for tur in acilista bosta kaydirma donus; do
      echo ""
      echo "**$tur**"
      echo '```'
      grep -E "Total frames rendered|Janky frames|percentile|Number Slow UI thread|Number Slow issue draw commands|Number Frame deadline missed" \
        "$CIKIS/performans-ilerleme-$tur.txt" | grep -v "GPU" | head -12 || true
      echo '```'
    done
    echo ""
    echo "Geri donus akisi: $(cat "$CIKIS/performans-ilerleme-donus-sure.txt" 2>/dev/null)"
  } > "$ozet"
  cat "$ozet"
  for a in window_animation_scale transition_animation_scale animator_duration_scale; do
    adb shell settings put global "$a" 0
  done
}

# Ilk acilis Metro paketini derler (minify): sonraki akislarin beklemesi kisalsin.
tohumla ozellik "${TEMALAR[0]}"
adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1
sleep 30

# Emulator sureci akis ortasinda kapanabiliyor: nedeni (bellek mi, cokme mi) gunlukten okunsun.
( while sleep 20; do echo "[bellek] $(date +%T) bos: $(free -m | awk '/Mem/{print $7}') MB, emulator: $(ps -eo rss=,comm= | awk '/qemu/{t+=$1} END{print int(t/1024)}') MB"; done ) &
BELLEK_IZI=$!
adb logcat -v time '*:W' > "$CIKIS/logcat.txt" 2>/dev/null &
LOGCAT_IZI=$!
trap 'kill "$BELLEK_IZI" "$LOGCAT_IZI" 2>/dev/null || true' EXIT

export PATH="$HOME/.maestro/bin:$PATH"
for tema in "${TEMALAR[@]}"; do
  HEDEF="$CIKIS/${PROFIL}-${tema}"
  mkdir -p "$HEDEF"
  for akis in scripts/maestro/ozellik/[0-9]*.yaml; do
    # AKIS_FILTRESI (workflow girdisi `akis_filtresi`): yalniz uyan akislar — tek ekran
    # icin 3,5 saatlik turu beklememek. Bos = hepsi (varsayilan davranis birebir).
    if [ -n "${AKIS_FILTRESI:-}" ] && ! [[ "$(basename "$akis")" =~ $AKIS_FILTRESI ]]; then
      continue
    fi
    # `# profil: <ad>` satiri: akis yalniz o profilde koşar (ornek: katlanabilir).
    akis_profili=$(sed -n 's/^# profil: *\([a-z|]*\).*/\1/p' "$akis" | head -1)
    if [ -n "$akis_profili" ] && ! [[ "$PROFIL" =~ ^($akis_profili)$ ]]; then
      continue
    fi
    varyant=$(sed -n 's/^# tohum: *\([a-z]*\).*/\1/p' "$akis" | head -1)
    varyant="${varyant:-ozellik}"
    echo "=== [$PROFIL/$tema] $akis (tohum: $varyant) ==="
    tohumla "$varyant" "$tema"
    # `# hazirlik: <ad>` satiri: akistan once adb ile cihaz durumu (sensor, izin) kurulur.
    hazirlik=$(sed -n 's/^# hazirlik: *\([a-z0-9-]*\).*/\1/p' "$akis" | head -1)
    if [ -n "$hazirlik" ]; then hazirlik_uygula "$hazirlik"; fi
    isaret=$(mktemp)
    # Bir akis dusse de digerleri cekilsin (her biri uygulamayi kendisi baslatir).
    maestro test "$akis" || echo "UYARI: $akis tamamlanamadi ($PROFIL/$tema)"
    # Emulator sessizce oldurulduyse neden (bellek / cokme) yalniz makine gunlugunde gorunur.
    if ! adb get-state >/dev/null 2>&1; then
      echo "UYARI: emulator dustu"
      # `saat_kur` cihazi sonsuza dek beklerdi.
      exit 1
    fi
    if [ -n "$hazirlik" ]; then hazirlik_bitir "$hazirlik" "$tema"; fi
    # Yalniz BU akisin kareleri: isaret dosyasindan yeni olanlar.
    find "$HOME/.maestro/tests" "$PWD/ozk" -newer "$isaret" -path '*ozk/*' \( -name '*.png' -o -name '*.mp4' \) \
      -exec cp {} "$HEDEF/" \; 2>/dev/null || true
    rm -f "$isaret"
    # `# kanal-dokumu` isaretli akis: paketin bildirim kanallari (ses/onem) metin olarak.
    if grep -q '^# kanal-dokumu' "$akis"; then
      sleep 5
      adb shell dumpsys notification 2>/dev/null         | awk -v pkg="$PAKET" '/AppSettings: /{i=($2==pkg);next} i&&/NotificationChannel\{/'         > "$HEDEF/kanallar-$(basename "$akis" .yaml).txt" || true
      echo "Kanal dokumu: $(wc -l < "$HEDEF/kanallar-$(basename "$akis" .yaml).txt") satir"
      grep -o "mId='vakit_bildirim[^']*'[^,]*\|mSound=[^,]*" "$HEDEF/kanallar-$(basename "$akis" .yaml).txt" | head -20 || true
    fi
  done
done

if [ "${PERFORMANS_OLCUMU:-}" = "1" ] && [ "$PROFIL" = "telefon" ]; then
  performans_olc || echo "UYARI: performans olcumu tamamlanamadi"
fi

# Ozet: dosya adi + boyut; akislarin bekledigi ama cikmayan kare → UYARI.
BEKLENEN=$(for a in scripts/maestro/ozellik/*.yaml; do p=$(sed -n 's/^# profil: *\([a-z|]*\).*/\1/p' "$a" | head -1); { [ -z "$p" ] || [[ "$PROFIL" =~ ^($p)$ ]]; } && grep -h 'takeScreenshot: ozk/' "$a"; done | sed 's/.*ozk\///' | sort -u || true)
for tema in "${TEMALAR[@]}"; do
  HEDEF="$CIKIS/${PROFIL}-${tema}"
  echo "--- $HEDEF ---"
  for f in "$HEDEF"/*.png; do
    [ -e "$f" ] || continue
    node -e 'const b=require("fs").readFileSync(process.argv[1]);console.log(process.argv[1].split("/").pop(), b.readUInt32BE(16)+"x"+b.readUInt32BE(20), (b.length/1024).toFixed(0)+" KB")' "$f"
  done
  for ad in $BEKLENEN; do
    [ -e "$HEDEF/$ad.png" ] || echo "UYARI: eksik kare $PROFIL-$tema/$ad.png"
  done
done
