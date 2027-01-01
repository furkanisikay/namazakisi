const { execFileSync } = require('child_process'); const fs = require('fs'); const { PNG } = require('pngjs');
const U = process.argv[2]; const kosul = (c, a) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
const sim = (...a) => { try { return kosul('xcrun', ['simctl', ...a]); } catch (e) { if (a[0] === 'terminate') return ''; throw e; } }; const bekle = (s) => new Promise((r) => setTimeout(r, s * 1000));
let n = 10;
const agac = () => { let v = []; try { v = JSON.parse(kosul('idb', ['ui', 'describe-all', '--udid', U])); } catch (e) { console.log('AGAC?', e.message.slice(0, 200)); } return v.filter((q) => q.AXLabel || q.AXValue).map((q) => ({ x: q.frame.x + q.frame.width / 2, y: q.frame.y + q.frame.height / 2, m: String(q.AXLabel || q.AXValue).replace(/\n/g, ' ') })); };
const ocr = () => { try { return execFileSync('python3', ['deneme/ocr.py', '/tmp/k.png'], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => { const [, x, y, m] = l.match(/^(\S+) (\S+) (.*)$/); return { x: +x / 3, y: +y / 3, m }; }); } catch (e) { console.log('GOZ?', String(e.stderr || e.message).slice(-300)); return []; } };
const oku = () => { sim('io', U, 'screenshot', '/tmp/k.png'); return [...agac(), ...ocr()]; };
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
  const EKLE = /Kestirme Ekle|Kestirmeyi Ekle/; let eklendi = false;
  const dene = async (ad) => { await bekle(6); let o = kare(ad); if (!o.some((q) => EKLE.test(q.m))) { sur(800, 300); await bekle(2); o = kare(ad + '-alt'); } if (!eklendi && o.some((q) => EKLE.test(q.m))) { await dok(ad + '-ekle', EKLE, 220, 890); await bekle(4); kare(ad + '-eklendi'); eklendi = true; console.log('EKLENDI', ad); } else { const k = o.find((q) => /^(Tamam|Bitti)$/.test(q.m)); if (k) { tap(k.x, k.y); await bekle(3); } } };
  const ON7 = process.argv[3] === '27'; const B = 'com.furkanisikay.namazakisi';
  const don = async (ad) => { sim('launch', U, B); await bekle(4); kare(ad); };
  const AYETVAR = () => oku().some((q) => /^Ayet$|, Ayet$/.test(q.m));
  await blok('kestirmeler-ilk', async () => { await ac('shortcuts://', /Kestirmeler|Sürdür/, 'arsiv'); if (ON7) await dok('surdur', /Sürdür/, 220, 890); await don('uygulama'); });
  await blok('uygulamadan', async () => {
    await adim('ayarlar', /^Ayarlar(, tab|$)/, /nün ayeti/i, { son: true }); await bekle(3);
    await adim('ayet-ekrani', /nün ayeti|^.*suresi, \d+\. ayet/i, /Kilit ekran/i, { sn: 40 });
    await adim('panel', /Kilit ekran/i, /^Ekleyin/, { sn: 20 }); kare('PANEL');
    await adim('paylasim', /^Ekleyin/, /Kestirmeler|AirDrop|Kopyala/i); await bekle(4); const o = kare('PAYLASIM');
    const k = o.filter((q) => /^Kestirmeler$/.test(q.m) && q.y > 500).pop(); console.log('PAYLASIMDA KESTIRMELER', !!k, k && [k.x | 0, k.y | 0]);
const EKRAN = () => { sim('io', U, 'screenshot', '/tmp/k.png'); const p = PNG.sync.read(fs.readFileSync('/tmp/k.png')); const q = (Math.round(710 * 3) * p.width + 74 * 3) * 4; return [p.data[q], p.data[q + 1], p.data[q + 2]].join(); };
    const ilk = EKRAN(); const T = (x, y, sn) => kosul('idb', ['ui', 'tap', String(x), String(y), '--duration', String(sn), '--udid', U]);
    for (const [ad, x, y, sn] of [['kisa', 74, 712, 0.05], ['orta', 74, 712, 0.15], ['yazi', 74, 760, 0.15], ['uzunca', 74, 712, 0.35]]) { T(x, y, sn); for (const t of [3, 8, 15]) { await bekle(t); kare('pay-' + ad + '-' + t); } const son = EKRAN(); console.log('PAYLAS', ad, ilk, '->', son); if (son !== ilk) break; }
    console.log('SURECLER', kosul('sh', ['-c', `xcrun simctl spawn ${U} launchctl list | grep -i "shortcut\\|workflow" || true`]));
    await dene('uygulamadan');
  });
  if (!eklendi) await blok('yedek-yol', async () => { const h = `${process.env.HOME}/Library/Developer/CoreSimulator/Devices/${U}/data/tmp/Ayet.shortcut`; fs.copyFileSync('deneme/dosya/ayet.shortcut', h); sim('openurl', U, 'file://' + h); await dene('dosya'); });
  await blok('otomasyon', async () => {
    await don('panele-donus'); if (!(await adim('otomasyon', /yenilenir/i, ON7 ? /^Otomasyon$/ : /Günün belirli/, { son: true }))) await ac(ON7 ? 'shortcuts://automations' : 'shortcuts://create-automation', /./, 'otomasyon-adres');
    if (ON7) {
      const DEN = [['uzun', () => kosul('idb', ['ui', 'tap', '362', '277', '--duration', '0.15', '--udid', U])], ['kaydir', () => kosul('idb', ['ui', 'swipe', '347', '277', '382', '277', '--duration', '0.4', '--udid', U])], ['saga', () => tap(372, 277)], ['sola', () => tap(350, 277)]];
      for (const [ad, f] of DEN) { await ac('shortcuts://automations', /Otomasyon/, 'liste-' + ad); f(); await bekle(4); kare('anahtar-' + ad); await ac('shortcuts://automations', /Otomasyon/, 'sonra-' + ad); const p = PNG.sync.read(fs.readFileSync('/tmp/k.png')); const k = (Math.round(277 * 3) * p.width + 352 * 3) * 4; const g = p.data[k + 1] - p.data[k]; console.log('ANAHTAR', ad, g); if (g > 60) break; }
    } else { await adim('saat', /Günün belirli/, null); await adim('hemen', /Hemen Çalıştır/, null); await adim('sonraki', /^Sonraki$/, null); await adim('sec', /^Ayet(,|$)/, null) || (await bekle(60), await dok('sec-konum', /^Ayet/, 306, 464)); kare('son'); await ac('shortcuts://automations', /Otomasyon/, 'otomasyonlar2'); }
  });
  await blok('calistir', async () => {
    await don('panele-donus2'); if (!(await adim('calistir', /^İzin verin/, null, { son: true }))) await ac('shortcuts://run-shortcut?name=Ayet', /./, 'calis-adres');
    for (const [i, x, y] of [[0, 320, 175], [1, 320, 151], [2, 220, 556]]) { tap(x, y); await bekle(7); kare('izin' + i); }
    await don('ikinci-oncesi'); await adim('ikinci', /^İzin verin/, null, { son: true }); await bekle(6); kare('ikinci-sonra');
    await bekle(8); kare('calis-bitti'); dugme('HOME'); await bekle(3); dugme('LOCK'); await bekle(3); dugme('LOCK'); await bekle(4); kare('son-kilit');
  });
})();
