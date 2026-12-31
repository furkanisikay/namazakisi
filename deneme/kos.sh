set -x
mkdir -p cikti/agac
exec > >(tee cikti/gunluk.txt) 2>&1
sw_vers; xcodebuild -version
python3 deneme/uret.py "cikti/ayet.shortcut"
echo "== IMZA"; for mod in anyone people-who-know-me; do perl -e 'alarm 60; exec @ARGV' shortcuts sign --mode $mod --input cikti/ayet.shortcut --output cikti/ayet-$mod.shortcut; echo "cikis $mod: $?"; done; ls -la cikti
RTKOK=$(xcrun simctl list runtimes -j | python3 -c 'import json,sys;print([r for r in json.load(sys.stdin)["runtimes"] if r["platform"]=="iOS" and r["isAvailable"]][-1]["runtimeRoot"])')
echo "== EYLEM TANIMI $RTKOK"
find "$RTKOK" -ipath '*workflowkit*' \( -name '*.plist' -o -name '*.loctable' -o -name '*.json' \) 2>/dev/null | head -60
python3 - "$RTKOK" <<'P'
import plistlib,sys,os,json
for kok in (sys.argv[1], '/System/Library/PrivateFrameworks'):
  for d,_,fs in os.walk(kok+'/System/Library/PrivateFrameworks' if kok!='/System/Library/PrivateFrameworks' else kok):
    if 'Workflow' not in d and 'ActionKit' not in d and 'Shortcuts' not in d: continue
    for f in fs:
      p=os.path.join(d,f)
      if not f.endswith(('.plist','.loctable','.strings')): continue
      try: v=plistlib.load(open(p,'rb'))
      except Exception: continue
      if f=='WFActions.plist':
        for k,x in v.items():
          if 'wallpaper' in k: print('TANIM',p,k,json.dumps(x,default=str,ensure_ascii=False))
      elif f.endswith('.loctable'):
        tr=v.get('tr',{}); en=v.get('en',{})
        for k,x in tr.items():
          if 'allpaper' in str(k) or 'uvar k' in str(x): print('TR',f,'|',k,'|',x)
      elif '/tr.lproj' in d:
        for k,x in v.items():
          if 'allpaper' in str(k) or 'uvar k' in str(x): print('TR',f,'|',k,'|',x)
P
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
kare(){ xcrun simctl io $UDID screenshot cikti/$1.png >/dev/null; idb ui describe-all --json --udid $UDID > cikti/agac/$1.json; }
idb connect $UDID
kare 01-uygulama
xcrun simctl openurl $UDID shortcuts://; sleep 10; kare 02-kisayollar
(cd cikti && python3 -m http.server 8123 >/dev/null 2>&1 &)
xcrun simctl openurl $UDID "shortcuts://import-shortcut?url=http%3A%2F%2Flocalhost%3A8123%2Fayet.shortcut&name=Ayet"; sleep 10; kare 03-imzasiz-ithal
xcrun simctl openurl $UDID "shortcuts://create-shortcut"; sleep 8; kare 04-yeni
xcrun simctl openurl $UDID "shortcuts://create-automation"; sleep 8; kare 05-otomasyon
ls -R "$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data/Containers/Shared/AppGroup" 2>/dev/null | grep -iE 'shortcut|workflow' | head; find "$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data" -iname 'Shortcuts.sqlite*' 2>/dev/null
DB=$(find "$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data" -iname 'Shortcuts.sqlite' | head -1); [ -n "$DB" ] && sqlite3 "$DB" .schema > cikti/sema.txt
exit 0
