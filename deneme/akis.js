const { execFileSync } = require('child_process'); const fs = require('fs');
const U = process.argv[2]; const kosul = (c, a) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26 });
const sim = (...a) => kosul('xcrun', ['simctl', ...a]); const bekle = (s) => new Promise((r) => setTimeout(r, s * 1000));
let n = 10;
const oku = () => { sim('io', U, 'screenshot', '/tmp/k.png'); return kosul('/tmp/metin-bul', ['/tmp/k.png']).split('\n').filter(Boolean).map((l) => { const [, x, y, m] = l.match(/^(\S+) (\S+) (.*)$/); return { x: +x / 3, y: +y / 3, m }; }); };
const kare = (ad) => { const o = oku(); const y = `cikti/${n++}-${ad}`; fs.copyFileSync('/tmp/k.png', `${y}.png`); fs.writeFileSync(`${y}.txt`, o.map((q) => `${q.x | 0},${q.y | 0} ${q.m}`).join('\n')); return o; };
const tap = (x, y) => kosul('idb', ['ui', 'tap', String(Math.round(x)), String(Math.round(y)), '--udid', U]);
async function dokun(re, ad, { son = false, dy = 0, sure = 4 } = {}) {
  for (let i = 0; i < 4; i++) { const a = oku().filter((q) => re.test(q.m)); const o = son ? a[a.length - 1] : a[0]; if (o) { tap(o.x, o.y + dy); await bekle(sure); kare(ad); console.log('dokunuldu', ad, o.m); return true; } await bekle(2); }
  console.log('BULUNAMADI', ad); kare(`yok-${ad}`); return false; }
const yaz = async (t, ad) => { kosul('idb', ['ui', 'text', t, '--udid', U]); await bekle(4); kare(ad); };
const ac = async (u, ad) => { sim('openurl', U, u); await bekle(7); kare(ad); };
const blok = async (ad, f) => { console.log('==', ad); try { await f(); } catch (e) { console.log('DUSTU', ad, e.message); } };
(async () => {
  await dokun(/^İzin Ver$/, 'izin');
  await ac('shortcuts://', 'arsiv');
  await blok('imzasiz', async () => { await ac('shortcuts://import-shortcut?url=http%3A%2F%2Flocalhost%3A8123%2Fayet.shortcut&name=Ayet', 'imzasiz'); await dokun(/^(Tamam|Kapat|OK)$/, 'imzasiz-kapat'); });
  await blok('kestirme', async () => {
    await ac('shortcuts://create-shortcut', 'yeni');
    await dokun(/^(Q ?)?(Eylem|İşlem|Ara).*/, 'arama', { son: true }); await yaz('ayeti', 'ara-ayet');
    await dokun(/G.n.n ayeti g.rseli/i, 'eylem1');
    await dokun(/(Eylem|İşlem).*(Ara|ara)|^Q? ?Ara/, 'arama2', { son: true }); await yaz('duvar', 'ara-duvar');
    await dokun(/Fotoğrafını Ayarla/, 'eylem2');
    kosul('idb', ['ui', 'swipe', '220', '300', '220', '800', '--duration', '0.5', '--udid', U]); await bekle(3); const o = kare('hazir');
    // Oynat dugmesi yazi degil: erisilebilirlik agacindan
    const agac = kosul('idb', ['ui', 'describe-all', '--json', '--udid', U]); fs.writeFileSync('cikti/agac-hazir.json', agac);
    const d = JSON.parse(agac).filter((q) => /Çalıştır|Oynat|Run|Play/i.test(q.AXLabel || '')).pop();
    if (d) { const f = d.frame; tap(f.x + f.width / 2, f.y + f.height / 2); await bekle(6); kare('calisti'); } else console.log('OYNAT YOK');
    for (let i = 0; i < 3; i++) if (!(await dokun(/İzin Ver/, `onay${i}`, { sure: 6 }))) break;
    kosul('idb', ['ui', 'button', 'LOCK', '--udid', U]); await bekle(3); kosul('idb', ['ui', 'button', 'LOCK', '--udid', U]); await bekle(3); kare('kilit');
    kosul('idb', ['ui', 'button', 'HOME', '--udid', U]); await bekle(3); kare('ana');
  });
  await blok('otomasyon', async () => {
    await ac('shortcuts://create-automation', 'otomasyon');
    await dokun(/^(Yeni Otomasyon|Kişisel Otomasyon Yarat|Otomasyon Yarat)$/, 'yeni-otomasyon');
    await dokun(/^Günün Saati|Günün Saati/, 'saat'); await dokun(/Hemen Çalıştır/, 'hemen'); await dokun(/^(Sonraki|İleri)$/, 'sonraki');
    await dokun(/Günün ayeti|Yeni Kestirme|Yeni Boş/i, 'secim'); await bekle(3); kare('son');
  });
})();
