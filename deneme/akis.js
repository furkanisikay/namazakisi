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
const ac = async (u, re, ad) => { for (let d = 0; ; d++) { try { sim('openurl', U, u); break; } catch (e) { if (d > 4) throw e; console.log('yeniden', u); await bekle(6); } } const v = await gorun(re, 60); await bekle(3); kare(ad); console.log('acildi', u, !!v); };
const blok = async (ad, f) => { console.log('==', ad); try { await f(); } catch (e) { console.log('DUSTU', ad, e.message); } };
const AYET = /ayeti g.rseli/i, DUVAR = /Foto.raf.n. Ayarla/i, ARA = /lem Aray/i;
(async () => {
  await bekle(30); if (await gorun(/^İzin Ver$/, 20)) await adim('izin', /^İzin Ver$/);
  const acik = (y) => { oku(); const p = PNG.sync.read(fs.readFileSync('/tmp/k.png')); const k = (Math.round(y * 3) * p.width + 353 * 3) * 4; return p.data[k + 1] - p.data[k] > 60; };
  const dugme = (b) => kosul('idb', ['ui', 'button', b, '--udid', U]);
  await blok('isinma', async () => {
    sim('terminate', U, 'com.furkanisikay.namazakisi');
    await ac('shortcuts://', /Kestirmeler/, 'arsiv'); await gorun(AYET, 60); await bekle(20);
    await ac('shortcuts://create-shortcut', /Yeni Kestirme/, 'isinma'); await adim('i-arama', ARA, null, { son: true }); await yaz('Namaz', AYET, 'i-ara');
    dugme('HOME'); await bekle(3); dugme('LOCK'); await bekle(3); dugme('LOCK'); await bekle(3); kare('once-kilit'); dugme('HOME'); await bekle(3); sim('terminate', U, 'com.apple.shortcuts'); await bekle(4);
  });
  await blok('otomasyon', async () => {
    await ac('shortcuts://create-automation', /Kişisel Otomasyon/, 'otomasyon');
    await adim('saat', /Günün belirli/, /Hemen Çalıştır|Sonraki|Onay/);
    for (let i = 0; i < 5; i++) { kosul('idb', ['ui', 'swipe', '246', '480', '246', '395', '--duration', '0.6', '--udid', U]); await bekle(2); } kare('saat-ileri');
    await adim('hemen', /Hemen Çalıştır/); await adim('sonraki', /^(Sonraki|İleri)$/, /Kestirme/); await adim('yarat', /Kestirme Yarat/, null);
    await adim('arama', ARA, null, { son: true }); await yaz('Namaz', AYET, 'ara-ayet'); await adim('eylem1', AYET, null, { son: true });
    await adim('arama2', ARA, null, { son: true }); await yaz('duvar', DUVAR, 'ara-duvar'); await adim('eylem2', DUVAR, null, { son: true });
    const yer = await gorun(/Ekran ve Ana/, 8); if (yer) { tap(yer[0].x, yer[0].y); await bekle(4); const o = kare('yer-acik'); const a = o.filter((q) => /^.{0,3}Ana Ekran$/.test(q.m)); console.log('YER', JSON.stringify(o.filter((q) => /Ekran/.test(q.m)))); if (a.length) { tap(a[a.length - 1].x, a[a.length - 1].y); await bekle(3); kare('yer-secildi'); } const t = await gorun(/^(Bitti|Tamam)$/, 3); if (t) tap(t[0].x, t[0].y); else if (await gorun(/^.{0,3}Ana Ekran$/, 3)) tap(220, 130); await bekle(3); kare('yer-sonuc'); }
    const g = await gorun(/Olarak Ayarla/, 8); const y = g ? g[g.length - 1].y : 338; tap(376, y); await bekle(3); const t = kare('ayrinti').find((q) => /nizlemeyi G/i.test(q.m));
    if (t) { for (let d = 0; d < 6 && acik(t.y); d++) { kosul('idb', ['ui', 'tap', '374', String(Math.round(t.y)), '--duration', '0.12', '--udid', U]); await bekle(2); } console.log('ONIZ acik mi', acik(t.y)); } kare('onizleme-kapali');
    tap(375, 901); await bekle(15); kare('calisti'); for (let i = 0; i < 2; i++) if (await gorun(/İzin Ver$/, 6)) await adim(`onay${i}`, /İzin Ver$/); else break;
    const b = await gorun(/^(Bitti|Tamam)$/, 4); if (b) tap(b[0].x, b[0].y); else tap(402, 104); await bekle(5); kare('kaydet');
    dugme('HOME'); await bekle(2); dugme('LOCK'); await bekle(4); dugme('LOCK'); await bekle(5); kare('sonra-kilit'); dugme('HOME'); await bekle(4); kare('sonra-ana');
    for (let i = 0; i < 10; i++) { await bekle(60); kare(`bekle${i}`); }
  });
})();
