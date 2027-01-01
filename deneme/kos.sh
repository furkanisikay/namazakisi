set -x
mkdir -p cikti/agac
exec > >(tee cikti/gunluk.txt) 2>&1
sw_vers; xcodebuild -version
python3 deneme/uret.py "cikti/ayet.shortcut"
echo "== IMZA"; true
python3 - <<'D'
import subprocess,json,glob,plistlib,os
kok=[r for r in json.loads(subprocess.check_output(['xcrun','simctl','list','runtimes','-j']))['runtimes'] if r['platform']=='iOS' and r['isAvailable']][-1]['runtimeRoot']
def oku(p):
  try: return plistlib.load(open(p,'rb'))
  except Exception: return {}
for app in glob.glob(kok+'/Applications/Shortcuts*.app')+glob.glob(kok+'/private/var/staged_system_apps/Shortcuts*.app'):
  print('KLASOR',app,os.listdir(app)[:15])
  for p in glob.glob(app+'/InfoPlist.loctable'): print('AD',json.dumps({k:(v.get('CFBundleDisplayName') if isinstance(v,dict) else None) for k,v in oku(p).items()},ensure_ascii=False))
  print('AD',json.dumps({p.split('/')[-2]:oku(p).get('CFBundleDisplayName') for p in glob.glob(app+'/*.lproj/InfoPlist.strings')},ensure_ascii=False))
W=kok+'/System/Library/PrivateFrameworks/'
ANA=['Always Allow','Allow Once','Add Shortcut','ADD_SHORTCUT_BUTTON','My Shortcuts','New Automation','Allow','Every Day','Daily','Set Wallpaper Photo (Action Name)','Time of Day','Run Immediately','Automation','Shortcuts','Allow Running When Locked']
for f in ('WorkflowKit','WorkflowUI','ActionKit'):
  d={}
  for p in glob.glob(W+f+'.framework/*.lproj/Localizable.strings'):
    v=oku(p); d[p.split('/')[-2][:-6]]={a:v[a] for a in ANA if a in v}
  for p in glob.glob(W+f+'.framework/Localizable.loctable'):
    for l,v in oku(p).items():
      if isinstance(v,dict): d.setdefault(l,{}).update({a:v[a] for a in ANA if a in v})
  print('DIL',f,json.dumps(d,ensure_ascii=False))
  import re
  H={}
  for p in glob.glob(W+f+'.framework/*.lproj/Localizable.strings'): H[p.split('/')[-2][:-6]]=oku(p)
  for p in glob.glob(W+f+'.framework/Localizable.loctable'):
    for l,v in oku(p).items():
      if isinstance(v,dict): H.setdefault(l,{}).update(v)
  for k,v in H.get('tr',{}).items():
    if isinstance(v,str) and len(v)<60 and (re.search(r'WFWallpaper',k) or re.search(r'nizlemeyi G|Kestirme Yarat|lem Aray|Kilitli Ekran|Hemen Çal|^Sonraki$',v)): print('CUMLE',f,json.dumps([k,{l:x.get(k) for l,x in H.items()}],ensure_ascii=False))
D
K=$(xcrun simctl list runtimes -j | python3 -c 'import json,sys;print([r for r in json.load(sys.stdin)["runtimes"] if r["platform"]=="iOS" and r["isAvailable"]][-1]["runtimeRoot"])')
find "$K/System/Library" "$K/../../../.." "$HOME/Library/Developer/CoreSimulator/Caches" /Library/Developer/CoreSimulator/Caches -name '*shared_cache*' -type f 2>/dev/null | sort -u | tee cikti/onbellek.txt
python3 - <<'D' > cikti/dize.txt &
import re,mmap
g=set()
for c in open('cikti/onbellek.txt').read().split('\n'):
  if not c or 'std' in c or '../' in c: continue
  with open(c,'rb') as f:
    m=mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ)
    for k in (rb'WFWorkflow\w{0,40}(?:Trigger|Automation)\w{0,40}',rb'WFTrigger\w{0,40}',rb'WFTimeOfDay\w{0,40}',rb'WF\w{0,40}TriggerRecord\w{0,30}'): g.update(x.decode() for x in re.findall(k,m))
print('\n'.join(sorted(g)))
D
python3 - "$K" <<'D' > cikti/tr.txt
import plistlib,sys,glob
for f in ('WorkflowKit','WorkflowUI','ActionKit'):
  for p in glob.glob(sys.argv[1]+'/System/Library/PrivateFrameworks/'+f+'.framework/**/*',recursive=True):
    if p.endswith('.loctable'): d=plistlib.load(open(p,'rb')).get('tr',{})
    elif '/tr.lproj/' in p and p.endswith('.strings'): d=plistlib.load(open(p,'rb'))
    else: continue
    for k,v in d.items():
      if isinstance(v,str): print(f,'|',k,'=>',v.replace('\n',' '))
D
[ -n "$SADECE_AD" ] && exit 0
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
node scripts/simulator-tohumla.js "$(xcrun simctl get_app_container $UDID $B data)" $B; xcrun simctl launch $UDID $B; sleep 25
xcrun swiftc -O -o /tmp/metin-bul scripts/simulator-metin-bul.swift; xcrun simctl io $UDID screenshot /tmp/k.png; /tmp/metin-bul /tmp/k.png | head -5; sw_vers; /tmp/metin-bul /tmp/k.png | head -3
idb connect $UDID
xcrun -sdk iphonesimulator clang -fobjc-arc -fmodules -arch arm64 -mios-simulator-version-min=17.0 -framework Foundation deneme/sor.m -o /tmp/sor && codesign -s - -f /tmp/sor && xcrun simctl spawn $UDID /tmp/sor "$PWD/cikti/ayet.shortcut" > cikti/sor.txt 2>&1; grep -vE '^  ' cikti/sor.txt | tail -40
cp deneme/dosya/ayet.shortcut cikti/imzali.shortcut; (cd deneme/dosya && python3 -m http.server 8123 >/dev/null 2>&1 &)
xcrun simctl io $UDID recordVideo --codec h264 --force cikti/kayit.mp4 & KP=$!; node deneme/akis.js $UDID $SURUM; kill -INT $KP; wait $KP
DB=$(find "$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data" -iname 'Shortcuts.sqlite' | head -1)
python3 - "$DB" <<'P'
import sqlite3,sys,plistlib,json
c=sqlite3.connect(sys.argv[1])
for (n,) in c.execute("select name from sqlite_master where type='table'").fetchall(): print('SAYI',n,c.execute('select count(*) from '+n).fetchone()[0])
for r in c.execute('select ZDATA from ZSHORTCUTACTIONS'):
  try: print('VERI',json.dumps(plistlib.loads(r[0]),default=str,ensure_ascii=False))
  except Exception as e: print('VERI?',e)
print('SUTUN',[x[1] for x in c.execute('pragma table_info(ZUNIFIEDTRIGGER)')])
for r in c.execute('select * from ZUNIFIEDTRIGGER'):
  for b in r:
    if isinstance(b,bytes):
      try: print('TETIK',plistlib.loads(b))
      except Exception: print('TETIK?',b[:600])
for t in ('ZUNIFIEDTRIGGER','ZTRIGGEREVENT','ZTRIGGER','ZSHORTCUTRUNEVENT'):
  try:
    for r in c.execute('select * from '+t): print(t,r)
  except Exception as e: print(e)
P
mkdir -p cikti/poster; PB="$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data"; find "$PB" -ipath '*poster*' -type f -size +20k \( -iname '*.heic' -o -iname '*.png' -o -iname '*.jp*g' -o -iname '*.plist' -o -iname '*.layerStack*' \) -mmin -40 | tee cikti/poster/liste.txt | head -60 | nl | while read i f; do cp "$f" "cikti/poster/$i-$(basename "$f")"; done; for f in cikti/poster/*.[hH][eE][iI][cC]; do sips -s format png "$f" --out "$f.png" >/dev/null 2>&1; done
xcrun simctl spawn $UDID log show --last 45m --style compact --predicate 'subsystem BEGINSWITH "com.apple.shortcuts" OR process == "siriactionsd" OR (process == "NamazAkisi" AND (subsystem CONTAINS[c] "shar" OR eventMessage CONTAINS[c] "activity" OR eventMessage CONTAINS[c] "shortcut")) OR process == "BackgroundShortcutRunner"' 2>/dev/null | gzip > cikti/kestirme-gunluk.txt.gz
exit 0
