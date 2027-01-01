#!/usr/bin/env bash
# Kolay yollar: sabah alarmi uyarisi, vakit ekran koruyucusu ve telefondan telefona tasima.
# 45-kolay-yollar.yaml akisindan sonra, uygulama bir kez acilmisken kosar (vakitler native depoda).
# $1 paket, $2 kare dizini, $3 APK. Beklenen olmazsa HATA yazar ve 1 ile biter.
set -uo pipefail
PAKET="$1"; K="$2"; APK="$3"; HATA=0
mkdir -p "$K"
yil=$(TZ=Europe/Istanbul date +%Y); gun=$(TZ=Europe/Istanbul date +%m%d)
kare() { adb exec-out screencap -p > "$K/$1.png"; }
saat() { adb shell date "$1" >/dev/null; sleep 3; }
yok() { echo "HATA: $1"; HATA=1; }
# Kabugun niyetlerinde tam yetki gerekir (SET_ALARM, yedek tasiyicisi).
adb root >/dev/null 2>&1 || true
adb wait-for-device
adb shell settings put global auto_time 0
adb shell input keyevent KEYCODE_HOME
bildirim() { adb shell dumpsys notification --noredact | grep -A60 "NotificationRecord.*$PAKET.*id=7298" | grep -E "android\.(title|text)=" | head -2; }

echo "== sabah alarmi =="
saat "${gun}2130${yil}"
# Saat uygulamasinin ilk acilisi.
adb shell am start -W -a android.intent.action.SHOW_ALARMS >/dev/null 2>&1; sleep 8
adb shell input keyevent KEYCODE_HOME
adb shell am start -a android.intent.action.SET_ALARM --ei android.intent.extra.alarm.HOUR 9 --ei android.intent.extra.alarm.MINUTES 30 --ez android.intent.extra.alarm.SKIP_UI true
sleep 12
adb shell dumpsys alarm | grep -A3 "Next alarm clock" | head -5
b=$(bildirim); echo "$b"; [ -n "$b" ] || yok "gunesten sonraki alarmda bildirim gelmedi"
adb shell input keyevent KEYCODE_HOME
adb shell cmd statusbar expand-notifications; sleep 4
kare 115-sabah-alarmi-bildirimi
dokun() {
  adb shell uiautomator dump /sdcard/p.xml >/dev/null 2>&1; adb pull /sdcard/p.xml /tmp/p.xml >/dev/null 2>&1
  local yer
  yer=$(node -e 'const s=require("fs").readFileSync("/tmp/p.xml","utf8");const d=(s.match(/<node [^>]*>/g)||[]).find(x=>new RegExp(process.argv[1],"i").test(x));const b=d&&d.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);if(b)console.log((+b[1]+ +b[3])/2|0,(+b[2]+ +b[4])/2|0)' "$1")
  [ -n "$yer" ] && adb shell input tap $yer || { echo "bulunamadi: $1"; return 1; }
  sleep 3
}
dugme='text="[^"]*(Alarm kur|Set alarm)'
if ! dokun "$dugme"; then
  dokun 'content-desc="(Genişlet|Expand)"' || true
  kare 115-sabah-alarmi-bildirimi-acik
  dokun "$dugme" || yok "Alarm kur dugmesi bulunamadi"
fi
sleep 8
kare 116-alarm-kurulunca
adb shell dumpsys alarm | grep -A3 "Next alarm clock" | head -5
[ -z "$(bildirim)" ] || yok "uygun alarm kurulunca bildirim kalkmadi"
adb shell cmd statusbar collapse

echo "== ekran koruyucu =="
adb shell settings put secure screensaver_components "$PAKET/.widget.VakitEkranKoruyucu"
adb shell settings put secure screensaver_enabled 1
adb shell settings put secure screensaver_activate_on_sleep 1
# Sistem ekran koruyucuyu pilde acmaz; sanal cihaz sarjda sayilsin.
adb shell dumpsys battery set ac 1; adb shell dumpsys battery set status 2
koruyucu() {
  saat "${gun}$1${yil}"
  adb shell input keyevent KEYCODE_WAKEUP; adb shell wm dismiss-keyguard
  adb shell cmd dreams start-dreaming || adb shell am start -n com.android.systemui/.Somnambulator
  sleep 6
  adb shell dumpsys dreams | grep -q "VakitEkranKoruyucu" || { yok "ekran koruyucu acilmadi ($1)"; adb shell dumpsys dreams | head -40; }
  kare "117-ekran-koruyucu-$2-$1"
  adb shell cmd dreams stop-dreaming; adb shell input keyevent KEYCODE_WAKEUP; adb shell input keyevent KEYCODE_HOME; sleep 2
}
adb shell settings put system accelerometer_rotation 0
for yon in 0 1; do
  adb shell settings put system user_rotation "$yon"; sleep 2
  for s in 0700 1330 1745 2200; do koruyucu "$s" "yon$yon"; done
done
adb shell settings put system user_rotation 0

echo "== yeni telefona tasima =="
# Play hizmetlerinin D2dTransport'u yalniz yedek alir ("Can't restore from D2d Transport"); iki yonu de
# deneyen, sistemin telefondan telefona bayragi tasiyan deneme tasiyicisidir (Android'in kendi testleri gibi).
T=com.android.localtransport/.LocalTransport
tercih=/data/data/$PAKET/shared_prefs; vt=/data/data/$PAKET/databases/RKStorage
sayi() { adb shell ls -la "$vt" 2>/dev/null | awk '{print $5}'; }
once=$(sayi); echo "once veritabani: $once bayt"; adb shell ls "$tercih"
# Zorla durdurulmus uygulama yedeklenmez ("Backup is not allowed"): acilip arka plana alinir.
adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 15
adb shell input keyevent KEYCODE_HOME; sleep 3
adb shell bmgr enable true
adb shell settings put secure backup_local_transport_parameters is_device_transfer=true
adb shell bmgr list transports
adb shell bmgr transport "$T"
adb shell bmgr init "$T"
adb shell bmgr backupnow "$PAKET" | tee /tmp/yedek.txt
if grep -q "Package $PAKET with result: Success" /tmp/yedek.txt; then
  adb uninstall "$PAKET" >/dev/null
  adb install -t "$APK"
  sleep 10
  kume=$(adb shell bmgr list sets | awk '/:/{print $1; exit}')
  [ -n "$(sayi)" ] || { echo "kurulumda gelmedi, elle geri yukleniyor"; adb shell bmgr restore "$kume" "$PAKET"; sleep 5; }
  echo "sonra veritabani: $(sayi) bayt"
  adb shell ls -R "/data/data/$PAKET" | head -60
  [ -n "$(sayi)" ] || yok "kayitlar yeni kuruluma gelmedi"
  for izin in POST_NOTIFICATIONS ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do adb shell pm grant "$PAKET" "android.permission.$izin" || true; done
  adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1 >/dev/null
  sleep 60
  kare 118-tasima-sonrasi
  adb shell am force-stop "$PAKET"
else
  yok "yedek alinamadi, telefondan telefona tasima denenemedi"
fi
adb shell settings delete secure backup_local_transport_parameters
adb shell bmgr transport com.google.android.gms/.backup.BackupTransportService
adb logcat -d | grep -iE "VeriTasima|SabahAlarmi|BackupRestore.*$PAKET|FullBackup|PFTBT" | tail -40
exit $HATA
