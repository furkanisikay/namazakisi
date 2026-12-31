set -x
mkdir -p cikti/agac
exec > >(tee cikti/gunluk.txt) 2>&1
sw_vers; xcodebuild -version
python3 deneme/uret.py "cikti/ayet.shortcut"
echo "== IMZA"; for mod in anyone people-who-know-me; do perl -e 'alarm 60; exec @ARGV' shortcuts sign --mode $mod --input cikti/ayet.shortcut --output cikti/ayet-$mod.shortcut; echo "cikis $mod: $?"; done; ls -la cikti
echo "== SIMULATOR"
UDID=$(xcrun simctl list devices available -j | python3 -c 'import json,sys;d=json.load(sys.stdin)["devices"];print([c["udid"] for k in sorted(d) if "iOS" in k for c in d[k] if c["name"].endswith("Pro Max")][-1])')
xcrun simctl boot $UDID; xcrun simctl bootstatus $UDID -b >/dev/null
T="$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data/Library/Preferences/.GlobalPreferences.plist"
xcrun simctl shutdown $UDID
/usr/libexec/PlistBuddy -c "Delete :AppleLanguages" "$T"; /usr/libexec/PlistBuddy -c "Add :AppleLanguages array" -c "Add :AppleLanguages:0 string tr-TR" "$T"
/usr/libexec/PlistBuddy -c "Delete :AppleLocale" "$T"; /usr/libexec/PlistBuddy -c "Add :AppleLocale string tr_TR" "$T"
xcrun simctl boot $UDID; xcrun simctl bootstatus $UDID -b >/dev/null
xcrun simctl listapps $UDID | grep -iE 'CFBundleIdentifier.*(shortcut|workflow)'
tar xzf uygulama.tgz; APP=$(find . -name 'Namaz*.app' -path '*iphonesimulator*' -not -path '*/Watch/*' | head -1); [ -z "$APP" ] && APP=$(find . -maxdepth 7 -name '*.app' -not -path '*/Watch/*' | head -1); echo "APP $APP"
B=com.furkanisikay.namazakisi
xcrun simctl install $UDID "$APP"; xcrun simctl launch $UDID $B; sleep 12; xcrun simctl terminate $UDID $B
node scripts/simulator-tohumla.js "$(xcrun simctl get_app_container $UDID $B data)" $B; xcrun simctl launch $UDID $B; sleep 20
xcrun swiftc -O -o /tmp/metin-bul scripts/simulator-metin-bul.swift
idb connect $UDID
(cd cikti && python3 -m http.server 8123 >/dev/null 2>&1 &)
node deneme/akis.js $UDID
DB=$(find "$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data" -iname 'Shortcuts.sqlite' | head -1)
python3 - "$DB" <<'P'
import sqlite3,sys,plistlib,json
c=sqlite3.connect(sys.argv[1])
for r in c.execute('select ZDATA from ZSHORTCUTACTIONS'):
  try: print('VERI',json.dumps(plistlib.loads(r[0]),default=str,ensure_ascii=False))
  except Exception as e: print('VERI?',e)
for t in ('ZTRIGGER',):
  try:
    for r in c.execute('select * from '+t): print(t,r)
  except Exception as e: print(e)
P
exit 0
