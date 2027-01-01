import glob,os,plistlib,sqlite3,sys
d=glob.glob(os.path.expanduser('~/Library/Developer/CoreSimulator/Devices/'+sys.argv[1]+'/data/**/Shortcuts.sqlite'),recursive=True)[0]
k=plistlib.load(open('cikti/ayet.shortcut','rb')); c=sqlite3.connect(d); q=lambda t:[x[1] for x in c.execute('pragma table_info(%s)'%t)]
print('TOHUM',d[-60:],q('ZSHORTCUT'),q('ZSHORTCUTACTIONS'),c.execute('select Z_PK,ZNAME,ZACTIONCOUNT from ZSHORTCUT').fetchall())
c.execute('update ZSHORTCUTACTIONS set ZDATA=?',(plistlib.dumps(k['WFWorkflowActions'],fmt=plistlib.FMT_BINARY),)); c.execute('update ZSHORTCUT set ZACTIONCOUNT=2'); c.commit()
if len(sys.argv)>2:
  c.execute('update ZUNIFIEDTRIGGER set ZDATA=?',(plistlib.dumps(k['WFWorkflowTriggers'][0],fmt=plistlib.FMT_BINARY),)); c.commit()
