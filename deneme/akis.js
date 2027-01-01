const { execFileSync } = require('child_process'); const fs = require('fs');
const U = process.argv[2]; const kosul = (c, a) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
const sim = (...a) => kosul('xcrun', ['simctl', ...a]); const bekle = (s) => new Promise((r) => setTimeout(r, s * 1000));
let n = 10;
const oku = () => { sim('io', U, 'screenshot', '/tmp/k.png'); return kosul('/tmp/metin-bul', ['/tmp/k.png']).split('\n').filter(Boolean).map((l) => { const [, x, y, m] = l.match(/^(\S+) (\S+) (.*)$/); return { x: +x / 3, y: +y / 3, m }; }); };
const kare = (ad, o = oku()) => { const y = `cikti/${n++}-${ad}`; fs.copyFileSync('/tmp/k.png', `${y}.png`); fs.writeFileSync(`${y}.txt`, o.map((q) => `${q.x | 0},${q.y | 0} ${q.m}`).join('\n')); return o; };
const tap = (x, y) => kosul('idb', ['ui', 'tap', String(Math.round(x)), String(Math.round(y)), '--udid', U]);
const gorun = async (re, sn = 40) => { for (let i = 0; i < sn / 2; i++) { const a = oku().filter((q) => re.test(q.m)); if (a.length) return a; await bekle(1.5); } return null; };
/** re'ye dokun, `sonra` gorunene kadar (en cok 3 dokunus). */
async function adim(ad, re, sonra, { son = false, sn = 25 } = {}) {
  for (let d = 0; d < 3; d++) {
    if (!(await gorun(re))) break; await bekle(2); const a = await gorun(re); if (!a) break;
    const o = son ? a[a.length - 1] : a[0]; tap(o.x, o.y); console.log('dokunuldu', ad, o.m, o.x | 0, o.y | 0);
    if (!sonra) { await bekle(6); kare(ad); return true; }
    if (await gorun(sonra, sn)) { await bekle(2); kare(ad); return true; }
  }
  console.log('OLMADI', ad); kare(`yok-${ad}`); return false; }
const yaz = async (t, sonra, ad) => { kosul('idb', ['ui', 'text', t, '--udid', U]); const v = await gorun(sonra, 30); await bekle(2); kare(ad); console.log('yazildi', t, !!v); };
const ac = async (u, re, ad) => { sim('openurl', U, u); const v = await gorun(re, 60); await bekle(3); kare(ad); console.log('acildi', u, !!v); };
const blok = async (ad, f) => { console.log('==', ad); try { await f(); } catch (e) { console.log('DUSTU', ad, e.message); } };
const AYET = /ayeti g.rseli/i, DUVAR = /Foto.raf.n. Ayarla/i, ARA = /lem Aray/i;
(async () => {
  await bekle(30); if (await gorun(/^İzin Ver$/, 20)) await adim('izin', /^İzin Ver$/);
  await blok('kestirme', async () => {
    await ac('shortcuts://', /Kestirmeler/, 'arsiv');
    await ac('shortcuts://create-shortcut', /Yeni Kestirme/, 'yeni');
    await adim('arama', ARA, null); await yaz('Namaz', AYET, 'ara-ayet');
    await adim('eylem1', AYET, null, { son: true });
    await adim('arama2', ARA, null, { son: true }); await yaz('duvar', DUVAR, 'ara-duvar');
    await adim('eylem2', DUVAR, null, { son: true });
    kosul('idb', ['ui', 'swipe', '220', '560', '220', '900', '--duration', '0.5', '--udid', U]); await bekle(4); kare('hazir');
    tap(375, 901);
    await bekle(10); kare('calisti');
    for (let i = 0; i < 3; i++) if (await gorun(/İzin Ver$/, 12)) await adim(`onay${i}`, /İzin Ver$/); else break;
    await bekle(8); kare('bitti');
    kosul('idb', ['ui', 'button', 'LOCK', '--udid', U]); await bekle(4); kosul('idb', ['ui', 'button', 'LOCK', '--udid', U]); await bekle(5); kare('kilit');
    kosul('idb', ['ui', 'button', 'HOME', '--udid', U]); await bekle(4); kare('ana');
  });
  await blok('otomasyon', async () => {
    await ac('shortcuts://create-automation', /Kişisel Otomasyon/, 'otomasyon');
    await adim('saat', /Günün belirli/, /Hemen Çalıştır|Sonraki|Onay/); 
    kosul('idb', ['ui', 'swipe', '246', '470', '246', '385', '--duration', '0.6', '--udid', U]); await bekle(3); kare('saat-ileri');
    await adim('hemen', /Hemen Çalıştır/); kosul('idb', ['ui', 'swipe', '100', '800', '100', '500', '--duration', '0.6', '--udid', U]); await bekle(2);
    const b = await gorun(/Bildir$/, 10); if (b) tap(390, b[0].y); await bekle(2); kare('bildir');
    await adim('sonraki', /^(Sonraki|İleri)$/, /Kestirme/); await bekle(4); kare('secim');
    await adim('son', /Yeni Kestirme/, null, { son: true });
    kosul('idb', ['ui', 'button', 'LOCK', '--udid', U]);
    for (let i = 0; i < 6; i++) { await bekle(45); kosul('idb', ['ui', 'button', 'HOME', '--udid', U]); await bekle(3); kare(`bekle${i}`); kosul('idb', ['ui', 'button', 'LOCK', '--udid', U]); }
  });
})();
