const { execFileSync } = require('child_process'); const fs = require('fs'); const { PNG } = require('pngjs');
const U = process.argv[2]; const kosul = (c, a) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
const sim = (...a) => { try { return kosul('xcrun', ['simctl', ...a]); } catch (e) { if (a[0] === 'terminate') return ''; throw e; } }; const bekle = (s) => new Promise((r) => setTimeout(r, s * 1000));
let n = 10;
const agac = () => { let v = []; try { v = JSON.parse(kosul('idb', ['ui', 'describe-all', '--udid', U])); } catch (e) { console.log('AGAC?', e.message.slice(0, 200)); } return v.filter((q) => q.AXLabel || q.AXValue).map((q) => ({ x: q.frame.x + q.frame.width / 2, y: q.frame.y + q.frame.height / 2, m: String(q.AXLabel || q.AXValue).replace(/\n/g, ' ') })); };
let goz = true;
const oku = () => { sim('io', U, 'screenshot', '/tmp/k.png'); if (goz) { try { return execFileSync('/tmp/metin-bul', ['/tmp/k.png'], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => { const [, x, y, m] = l.match(/^(\S+) (\S+) (.*)$/); return { x: +x / 3, y: +y / 3, m }; }); } catch (e) { goz = false; console.log('GOZ?', String(e.stderr || e.message).slice(0, 600)); } } return agac(); };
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
  const sur = (y1, y2) => kosul('idb', ['ui', 'swipe', '220', String(y1), '220', String(y2), '--duration', '0.5', '--udid', U]);
  const uzun = (x, y) => kosul('idb', ['ui', 'tap', String(x), String(y), '--duration', '1.8', '--udid', U]);
  await blok('otomasyon27', async () => {
    await ac('shortcuts://create-automation', /Otomasyon/, 'otomasyon'); sur(800, 300); await bekle(3); kare('otomasyon-alt'); sur(300, 800); await bekle(3);
    await adim('saat', /Günün belirli/, null); sur(800, 400); await bekle(2); kare('saat-alt'); await adim('sonraki', /^(Sonraki|İleri|Bitti)$/, null); kare('sonra');
    sim('terminate', U, 'com.apple.shortcuts');
  });
  await blok('kestirme27', async () => {
    await ac('shortcuts://create-shortcut', /Yeni Kestirme|lem Aray/, 'duzenleyici'); await adim('otomasyon-bolumu', /^Otomasyon/, null); sur(800, 300); await bekle(3); kare('duzenleyici-alt');
    sim('terminate', U, 'com.apple.shortcuts');
  });
  await blok('widget', async () => {
    dugme('HOME'); await bekle(2); dugme('LOCK'); await bekle(4); dugme('LOCK'); await bekle(4); uzun(220, 560); await bekle(5); kare('kilit-uzun');
    await adim('ozellestir', /zelle.tir/, null); await adim('kilitli', /^Kilitli Ekran/, null); tap(220, 330); await bekle(5); kare('widget-alani'); await adim('uygulama', /Namaz Ak/, null); kare('widget-listesi'); tap(220, 620); await bekle(4); kare('widget-eklendi');
    const b = await gorun(/^Bitti$/, 4); if (b) tap(b[0].x, b[0].y); await bekle(4); kare('widget-son');
  });
})();
