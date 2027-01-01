const { execFileSync } = require('child_process'); const fs = require('fs'); const { PNG } = require('pngjs');
const U = process.argv[2]; const kosul = (c, a) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
const sim = (...a) => { try { return kosul('xcrun', ['simctl', ...a]); } catch (e) { if (a[0] === 'terminate') return ''; throw e; } }; const bekle = (s) => new Promise((r) => setTimeout(r, s * 1000));
let n = 10;
const agac = () => { let v = []; try { v = JSON.parse(kosul('idb', ['ui', 'describe-all', '--udid', U])); } catch (e) { console.log('AGAC?', e.message.slice(0, 200)); } return v.filter((q) => q.AXLabel || q.AXValue).map((q) => ({ x: q.frame.x + q.frame.width / 2, y: q.frame.y + q.frame.height / 2, m: String(q.AXLabel || q.AXValue).replace(/\n/g, ' ') })); };
let goz = true;
const oku = () => { sim('io', U, 'screenshot', '/tmp/k.png'); if (goz) { try { return execFileSync('python3', ['deneme/ocr.py', '/tmp/k.png'], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => { const [, x, y, m] = l.match(/^(\S+) (\S+) (.*)$/); return { x: +x / 3, y: +y / 3, m }; }); } catch (e) { goz = false; console.log('GOZ?', String(e.stderr || e.message).slice(0, 600)); } } return agac(); };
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
  const sur = (y1, y2) => kosul('idb', ['ui', 'swipe', '220', String(y1), '220', String(y2), '--duration', '0.5', '--udid', U]);
  const uzun = (x, y) => kosul('idb', ['ui', 'tap', String(x), String(y), '--duration', '1.8', '--udid', U]);
  const dok = async (ad, re, x, y) => { const o = oku().filter((q) => re && re.test(q.m))[0]; tap(o ? o.x : x, o ? o.y : y); console.log('dok', ad, o ? o.m : 'konumla', o ? o.x | 0 : x, o ? o.y | 0 : y); await bekle(6); kare(ad); return !!o; };
  await blok('widget', async () => {
    dugme('HOME'); await bekle(2); dugme('LOCK'); await bekle(4); dugme('LOCK'); await bekle(4); uzun(220, 560); await bekle(5); kare('kilit-uzun');
    await dok('ozellestir', /zelle.tir/, 220, 888); await dok('widget-alani', /TAKIMI/, 220, 761);
    sur(800, 560); await bekle(3); kare('widget-alt'); await dok('uygulama', /Namaz Ak/, 220, 800); const yana = async () => { kosul('idb', ['ui', 'swipe', '380', '760', '60', '760', '--duration', '0.3', '--udid', U]); await bekle(3); };
    await yana(); let o = kare('widget-yana'); if (!o.some((q) => /Günün ayeti/.test(q.m) && q.x > 0 && q.x < 440)) { await yana(); kare('widget-yana2'); } tap(220, 672); await bekle(5); kare('widget-dokun'); tap(402, 448); await bekle(4); kare('widget-kapat'); tap(402, 448); await bekle(4); kare('widget-kapat2'); await dok('widget-bitti', /^Bitti$/, 356, 33); await bekle(1); kare('widget-sec-alt');
    dugme('LOCK'); await bekle(3); dugme('LOCK'); await bekle(3); kare('widget-son'); dugme('HOME'); await bekle(3);
  });
  await blok('elle27', async () => {
    await ac('shortcuts://', /Kestirmeler|Sürdür/, 'arsiv'); await dok('surdur', /Sürdür/, 220, 890);
    await ac('shortcuts://create-automation', /Kestirme|Otomasyon/, 'otomasyon'); await dok('duzenle', /^Düzenle$/, 372, 84); await bekle(2);
    await dok('oto', /tomasyon$/, 92, 606); await dok('saatli', /belirli bir saat/, 220, 214); await dok('saat-alani', /^Saat$/, 232, 220); sur(700, 500); await bekle(2); kare('saat-alani-alt');
    await dok('saat-bitti', /^(Bitti|Tamam)$/, 400, 84);
    for (const [t, re] of [['Namaz', AYET], ['Duvar', DUVAR]]) { await dok('ara-' + t, /^.{0,3}Aray.n/, 200, 850); await bekle(2); kosul('idb', ['ui', 'text', t, '--udid', U]); await bekle(5); await dok('ekle-' + t, re, 220, 250); await bekle(3); }
    kare('islemler'); await dok('ok', /Ayarla/, 400, 330); kare('islemler2');
    await dok('geri', null, 40, 84); await ac('shortcuts://automations', /Otomasyon/, 'otomasyonlar');
  });
  await blok('imzasiz', async () => { await ac('shortcuts://import-shortcut?url=http://localhost:8123/ayet.shortcut&name=Ayet', /Ekle|açılam|içe|hata/i, 'imzasiz'); });
})();
