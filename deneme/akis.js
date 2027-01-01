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
  const dur = async () => { sim('terminate', U, 'com.apple.shortcuts'); await bekle(3); for (const b of ['siriactionsd', 'BackgroundShortcutRunner']) { try { kosul('xcrun', ['simctl', 'spawn', U, 'killall', '-9', b]); } catch { try { kosul('pkill', ['-9', '-f', `RuntimeRoot.*${b}`]); } catch { console.log('durmadi', b); } } } await bekle(4); };
  await blok('hazir', async () => {
    await ac('shortcuts://', /Kestirmeler|Sürdür/, 'arsiv'); await dok('surdur', /Sürdür/, 220, 890);
    await ac('shortcuts://create-automation', /Kestirme|Otomasyon/, 'otomasyon'); await dok('duzenle', /^Düzenle$/, 372, 84); await bekle(2);
    await dok('oto', /tomasyon$/, 92, 606); await dok('saatli', /belirli bir saat/, 220, 214); await dok('kapat', null, 40, 84); await bekle(3);
    await dur(); console.log(execFileSync('python3', ['deneme/tohum.py', U, 't'], { encoding: 'utf8' }));
    await ac('shortcuts://', /Kestirme/, 'hazir-arsiv'); await ac('shortcuts://open-shortcut?name=Yeni%20Kestirme', /Kestirme/, 'hazir-ac'); await dok('hazir-duzenle', /^Düzenle$/, 372, 84); await bekle(3); kare('hazir-islemler');
    await ac('shortcuts://automations', /Otomasyon/, 'hazir-otomasyonlar');
    await ac('shortcuts://run-shortcut?name=Yeni%20Kestirme', /./, 'hazir-calis'); for (let i = 0; i < 4; i++) { await bekle(6); kare('hazir-calis' + i); }
    for (const re of [/^(İzin Ver|Her Zaman İzin Ver|Sürdür)$/]) if (oku().some((q) => re.test(q.m))) { await dok('hazir-izin', re, 294, 604); await bekle(8); kare('hazir-izin2'); }
    dugme('HOME'); await bekle(3); dugme('LOCK'); await bekle(3); dugme('LOCK'); await bekle(4); kare('hazir-kilit');
  });
})();
