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
  const EKLE = /Kestirme Ekle|Kestirmeyi Ekle/; let eklendi = false;
  const dene = async (ad) => { await bekle(6); let o = kare(ad); if (!o.some((q) => EKLE.test(q.m))) { sur(800, 300); await bekle(2); o = kare(ad + '-alt'); } if (!eklendi && o.some((q) => EKLE.test(q.m))) { await dok(ad + '-ekle', EKLE, 220, 890); await bekle(4); kare(ad + '-eklendi'); eklendi = true; console.log('EKLENDI', ad); } else { const k = o.find((q) => /^(Tamam|Bitti)$/.test(q.m)); if (k) { tap(k.x, k.y); await bekle(3); } } };
  await blok('ice-aktar', async () => {
    await ac('shortcuts://', /Kestirmeler|Sürdür/, 'arsiv'); await dok('surdur', /Sürdür/, 220, 890);
    await ac('shortcuts://import-shortcut?url=http%3A%2F%2Flocalhost%3A8123%2Fayet.shortcut&name=G%C3%BCn%C3%BCn%20ayeti', /./, 'url'); await dene('url2');
    const h = `${process.env.HOME}/Library/Developer/CoreSimulator/Devices/${U}/data/tmp/Günün ayeti.shortcut`; fs.copyFileSync('deneme/dosya/ayet.shortcut', h);
    try { sim('openurl', U, 'file://' + encodeURI(h)); await dene('dosya'); } catch (e) { console.log('DUSTU dosya', e.message.slice(0, 200)); }
    await ac('http://localhost:8123/ayet.shortcut', /./, 'safari'); await dok('safari-indir', /İndir/, 300, 540); await bekle(4); kare('safari-indi'); await dok('safari-ok', null, 40, 900); kare('safari-ok2');
  });
  await blok('sonra', async () => {
    await ac('shortcuts://', /Kestirme/, 'liste'); await ac('shortcuts://automations', /Otomasyon/, 'otomasyonlar'); await dok('ac-anahtar', null, 390, 265); await bekle(3); kare('anahtar-acik');
    for (const ad of ['G%C3%BCn%C3%BCn%20ayeti', 'ayet']) { await ac('shortcuts://run-shortcut?name=' + ad, /./, 'calis'); for (let i = 0; i < 2; i++) { await bekle(4); kare('calis' + i); } if (oku().some((q) => /^Allow$|İzin Ver$/.test(q.m))) { await dok('izin', /^Allow$|^İzin Ver$/, 320, 176); await bekle(8); kare('izin-sonra'); if (oku().some((q) => /^Allow$|İzin Ver$/.test(q.m))) { await dok('izin2', /^Allow$|^İzin Ver$/, 320, 176); await bekle(8); kare('izin-sonra2'); } break; } }
    await bekle(6); dugme('HOME'); await bekle(3); dugme('LOCK'); await bekle(3); dugme('LOCK'); await bekle(4); kare('son-kilit');
  });
})();
