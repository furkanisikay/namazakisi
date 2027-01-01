const { execFileSync } = require('child_process'); const fs = require('fs'); const { PNG } = require('pngjs');
const U = process.argv[2]; const kosul = (c, a) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
const sim = (...a) => { try { return kosul('xcrun', ['simctl', ...a]); } catch (e) { if (a[0] === 'terminate') return ''; throw e; } }; const bekle = (s) => new Promise((r) => setTimeout(r, s * 1000));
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
  const iki = async (o) => {
    await adim(`${o}arama`, ARA, null, { son: true }); await yaz('Namaz', AYET, `${o}ara-ayet`); await adim(`${o}eylem1`, AYET, null, { son: true });
    await adim(`${o}arama2`, ARA, null, { son: true }); await yaz('duvar', DUVAR, `${o}ara-duvar`); await adim(`${o}eylem2`, DUVAR, null, { son: true });
    const g = await gorun(/Olarak Ayarla/, 8); const y = g ? g[g.length - 1].y : 338; tap(376, y); await bekle(3); const a = kare(`${o}ayrinti`);
    const t = a.find((q) => /nizlemeyi G/i.test(q.m)); if (!t) return console.log('ANAHTAR YOK');
    const acik = () => { oku(); const p = PNG.sync.read(fs.readFileSync('/tmp/k.png')); const k = (Math.round(t.y * 3) * p.width + 353 * 3) * 4; return p.data[k + 1] - p.data[k] > 60; };
    for (let d = 0; d < 6 && acik(); d++) { kosul('idb', ['ui', 'tap', '374', String(Math.round(t.y)), '--duration', '0.12', '--udid', U]); await bekle(2); } console.log('ONIZ acik mi', acik());
    kare(`${o}onizleme-kapali`);
  };
  await blok('kestirme', async () => {
    await ac('shortcuts://', /Kestirmeler/, 'arsiv'); await gorun(AYET, 60); await bekle(20);
    await ac('shortcuts://create-shortcut', /Yeni Kestirme/, 'isinma'); await adim('i-arama', ARA, null, { son: true }); await yaz('Namaz', AYET, 'i-ara');
    sim('terminate', U, 'com.apple.shortcuts'); await bekle(4);
    sim('terminate', U, 'com.apple.shortcuts'); await bekle(3); await ac('shortcuts://create-shortcut', /Yeni Kestirme/, 'yeni');
    await iki('');
    tap(375, 901); await bekle(8); kare('calisti');
    for (let i = 0; i < 3; i++) if (await gorun(/İzin Ver$/, 12)) await adim(`onay${i}`, /İzin Ver$/); else break;
    await bekle(15); kare('bitti'); const v = await gorun(/^Bitti$/, 4); if (v) { tap(v[0].x, v[0].y); await bekle(6); kare('onizleme-bitti'); }
    kosul('idb', ['ui', 'button', 'LOCK', '--udid', U]); await bekle(4); kosul('idb', ['ui', 'button', 'LOCK', '--udid', U]); await bekle(6); kare('kilit');
    kosul('idb', ['ui', 'button', 'HOME', '--udid', U]); await bekle(4); kare('ana');
  });
  await blok('otomasyon', async () => {
    sim('terminate', U, 'com.furkanisikay.namazakisi');
    sim('terminate', U, 'com.apple.shortcuts'); await bekle(4);
    await ac('shortcuts://create-automation', /Kişisel Otomasyon/, 'otomasyon');
    await adim('saat', /Günün belirli/, /Hemen Çalıştır|Sonraki|Onay/);
    for (let i = 0; i < 3; i++) { kosul('idb', ['ui', 'swipe', '246', '480', '246', '395', '--duration', '0.6', '--udid', U]); await bekle(2); } kare('saat-ileri');
    await adim('hemen', /Hemen Çalıştır/);
    await adim('sonraki', /^(Sonraki|İleri)$/, /Kestirme/);
    await adim('yarat', /Kestirme Yarat/, null);
    await iki('o-');
    const b = (await gorun(/^(Bitti|Tamam)$/, 4)); if (b) tap(b[0].x, b[0].y); else tap(402, 84);
    await bekle(5); kare('kaydet');
    kosul('idb', ['ui', 'button', 'HOME', '--udid', U]);
    for (let i = 0; i < 8; i++) { await bekle(60); kare(`bekle${i}`); kosul('idb', ['ui', 'button', 'HOME', '--udid', U]); }
  });
})();
