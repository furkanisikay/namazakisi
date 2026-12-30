#!/usr/bin/env bash
# Hutbede telefon hatirlatmasinin GERCEK alarmla denemesi: ayni pencerede once hareketsiz telefon
# (hicbir sey gelmemeli), sonra elde kipirdayan telefon (tek bildirim gelmeli). Cihaz saati hutbe
# penceresine alinmis, uygulama bir kez acilmis olmali (pencereleri JS yazar).
#   bash scripts/android-hutbe-telefon.sh <paket> <cikis-dizini>
set -euo pipefail
PAKET="$1"; CIKIS="$2"
var_mi() { adb shell dumpsys notification --noredact 2>/dev/null | sed -n '/Notification List/,/^  $/p' | grep -c 'channel=hutbe_telefon' || true; }

adb shell am force-stop "$PAKET"
simdi=$(adb shell date +%s | tr -d '\r')
yazi="{&quot;yerId&quot;:&quot;kare&quot;,&quot;ad&quot;:&quot;Cami&quot;,&quot;cuma&quot;:true,&quot;girisMs&quot;:1,&quot;bitisMs&quot;:$(((simdi + 3600) * 1000))}"
adb shell run-as "$PAKET" cat shared_prefs/namazakisi_cami.xml > /tmp/hutbe-cami.xml
# sed DEGIL: metindeki `&` sed'de "eslesen parca" demektir.
python3 - "$yazi" <<'PY'
import re, sys
f = "/tmp/hutbe-cami.xml"
s = re.sub(r'\s*<string name="camide">.*?</string>', "", open(f, encoding="utf8").read(), flags=re.S)
open(f, "w", encoding="utf8").write(s.replace("</map>", f'<string name="camide">{sys.argv[1]}</string></map>'))
PY
adb push /tmp/hutbe-cami.xml /data/local/tmp/hutbe-cami.xml >/dev/null
adb shell run-as "$PAKET" cp /data/local/tmp/hutbe-cami.xml shared_prefs/namazakisi_cami.xml
eski_sure=$(adb shell settings get system screen_off_timeout | tr -d '\r')
adb shell settings put system screen_off_timeout 60000
adb shell svc power stayon true || true
adb shell settings put global heads_up_notifications_enabled 1
adb emu sensor set acceleration 0:9.77622:0.813417 || true
adb shell monkey -p "$PAKET" -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 30
# Baska bir uygulama onde: ayarlar.
adb shell am start -a android.settings.SETTINGS >/dev/null
echo "camide: $(adb shell run-as "$PAKET" cat shared_prefs/namazakisi_cami.xml | grep -c 'name="camide"' || true)"
echo "hutbe ayari: $(adb shell run-as "$PAKET" cat shared_prefs/namazakisi_hutbe.xml | tr -d '\r\n')"
adb shell dumpsys alarm | grep -B1 -A4 HUTBE_YOKLA | head -12 || true

echo "1) masada duran telefon, 5 dk"
sleep 300
sakin=$(var_mi)
adb exec-out screencap -p > "$CIKIS/110-hutbe-13-duran-telefon.png" || true

echo "2) elde kipirdayan telefon, en cok 7 dk"
geldi=0
for i in $(seq 1 420); do
  adb emu sensor set acceleration "$((i % 2)):9.6:$((i % 3))" >/dev/null || true
  if [ $((i % 3)) = 0 ] && [ "$(var_mi)" != 0 ]; then
    geldi=1
    adb exec-out screencap -p > "$CIKIS/110-hutbe-14-elde-telefon.png" || true
    echo "bildirim ${i}. adimda geldi ($(adb shell date +%T | tr -d '\r'))"
    break
  fi
  sleep 1
done
echo "iz: $(adb shell run-as "$PAKET" cat shared_prefs/namazakisi_hutbe.xml | tr -d '\r\n')"
adb shell settings put global heads_up_notifications_enabled 0
# Ekran acik birakilir: sonraki akislar kapali ekranda duser.
adb shell settings put system screen_off_timeout "$eski_sure"
echo "SONUC hutbede telefon: duran=$sakin (0 olmali), elde=$geldi (1 olmali)"
[ "$sakin" = 0 ] && [ "$geldi" = 1 ]
