/**
 * Yavaş televizyon için hazır çekilmiş hareketler: 3B figürün her hareket karesi bir kez çizilir,
 * yalnız figürün kapladığı parça saklanır. Çıktı: `tv/rehber/kare-<cins>.bin` (sayfanın `oku` biçimi).
 *
 *   npm run paketle --prefix scripts/rehber && node scripts/rehber/kareler.cjs     (Playwright gerekir, ~10 dk)
 *
 * Figür, kıyafet ya da oda değişince yeniden çalıştırılır; `tv/rehber/hazir.js` oynatır.
 */
const { chromium } = require('playwright');
const { gzipSync } = require('node:zlib');
const { writeFileSync } = require('node:fs');
const path = require('node:path');
const KOK = path.join(__dirname, '../..'), OLCEK = 1.5;
// kamera: [yön°, yükseklik°, uzaklık m], baktığı nokta
const KAMERA = {
  genis: [[52, 8, 5.2], [0, -.3, .82]], on: [[-4, 8, 3.4], [0, -.1, .55]], parmak: [[-32, 16, 2.9], [0, -.1, .5]],
  say: [[-30, 20, 2.3], [0, -.15, .5]], ayakta: [[0, 6, 5.2], [0, 0, .85]],
};
const PARCA = { sehadet: 'parmak', selam_sag: 'on', selam_sol: 'on', aselam_sag: 'ayakta', aselam_sol: 'ayakta', dua: 'on', tesbih: 'say', say: 'say', birak: 'say', al: 'say', cek: 'say' };
const ZEMIN = [-510, 0, 1980, 750]; // arka planın 960×540 sahnedeki yeri: menüde uzaklaşan ve sağdan sola kayan görünüm de dolar

const ayar = (() => { // sayfanın açılması için en az girdi
  const sozluk = require('esbuild').buildSync({ entryPoints: [path.join(KOK, 'src/core/dil/sozluk/tr/index.ts')], bundle: true, write: false, format: 'cjs', loader: { '.ts': 'ts' } });
  const m = { exports: {} }; new Function('module', 'exports', 'require', sozluk.outputFiles[0].text)(m, m.exports, require);
  const s = m.exports.tr;
  return { dil: 'tr', rtl: false, metin: s.rehber.sayfa, baslik: '', rakamlar: '0123456789', adlar: { ...s.kaza.adlar, ...s.nafile.adlar }, kucuk: s.kaza.kucuk, aciklama: {}, sesler: [], yazi: [], tv: { canli: true }, simdi: { id: 'ogle', saat: '', saatler: {} },
    veri: Object.fromEntries(['oda', 'erkek', 'kadin', 'ayetler'].map(k => [k, k + '.bin'])), tema: { koyu: false, zemin: '#fff', yazi: '#000', soluk: '#777', cizgi: '#ddd' } };
})();

async function sayfa(tarayici, cins) {
  const q = await tarayici.newPage({ viewport: { width: 960, height: 540 } });
  q.on('pageerror', e => console.error('HATA', e.message));
  await q.addInitScript(a => { window.ReactNativeWebView = { injectedObjectJson: () => JSON.stringify(a), postMessage() {} }; }, { ...ayar, saklanan: { cins, film: true, ipucu: true, sesli: false } });
  await q.goto('file://' + path.join(KOK, 'assets/rehber/sayfa.html'));
  await q.waitForFunction(() => window.rehber?.H.hazir, null, { timeout: 120000 });
  await q.evaluate(({ KAMERA, OLCEK }) => {
    const R = window.rehber, s = R.sahne(), i = s.insan, c = s.kam; R.gorunur(false);
    R.S.sayma = 'tesbih'; R.kur('tesbihat', 0); R.git(R.H.a.findIndex(a => a.durus === 'tane')); R.kare(.01, 1); // tesbih sahneye girsin
    const P = i.parca, tuval = document.createElement('canvas'), k2 = tuval.getContext('2d', { willReadFrequently: true });
    const kadraj = (grup, [x, y, w, h]) => {
      const [[yon, yuk, u], m] = KAMERA[grup], a = yon * Math.PI / 180, e = yuk * Math.PI / 180;
      s.c.setPixelRatio(OLCEK); s.c.setSize(w, h, false); c.aspect = 960 / 540; c.setViewOffset(960, 540, x, y, w, h);
      c.position.set(m[0] + Math.sin(a) * Math.cos(e) * u, m[1] - Math.cos(a) * Math.cos(e) * u, m[2] + Math.sin(e) * u); c.lookAt(...m); c.updateProjectionMatrix();
    };
    const al = () => { s.c.render(s.s, c); tuval.width = s.c.domElement.width; tuval.height = s.c.domElement.height; k2.drawImage(s.c.domElement, 0, 0); return k2.getImageData(0, 0, tuval.width, tuval.height).data; };
    const webp = (x, y, w, h, q) => { const d = document.createElement('canvas'); d.width = w; d.height = h; d.getContext('2d').drawImage(tuval, x, y, w, h, 0, 0, w, h); return d.toDataURL('image/webp', q).split(',')[1]; };
    const bos = f => { const g = [i.kok.visible, s.yerG.visible, i.tes.kok.visible]; i.kok.visible = s.yerG.visible = i.tes.kok.visible = false; const d = f(); [i.kok.visible, s.yerG.visible, i.tes.kok.visible] = g; return d; };
    const zeminler = {};
    window.zemin = (grup, yer) => { kadraj(grup, yer); return bos(() => (al(), webp(0, 0, tuval.width, tuval.height, .86))); };
    window.cek = (grup, no) => {
      kadraj(grup, [0, 0, 960, 540]); const z = zeminler[grup] ||= bos(al), tesbihli = no >= P.al.a; i.tes.kok.visible = tesbihli; i.kare([[no, 1]], s.yerDoku);
      if (tesbihli) { const x = Math.max(0, no - P.cek.a + 1) / 12; i.tes.ilk = no < P.al.a + 2; i.tes.kare(.07, no >= P.al.a + 54, x, true); }
      const d = al(), W = tuval.width, B = tuval.height; let x0 = W, y0 = B, x1 = 0, y1 = 0;
      for (let y = 0, o = 0; y < B; y++) for (let x = 0; x < W; x++, o += 4) if (Math.abs(d[o] - z[o]) + Math.abs(d[o + 1] - z[o + 1]) + Math.abs(d[o + 2] - z[o + 2]) > 9) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      x0 = Math.max(0, x0 - 6); y0 = Math.max(0, y0 - 6); x1 = Math.min(W, x1 + 7); y1 = Math.min(B, y1 + 7);
      return [x0, y0, x1 - x0, y1 - y0, webp(x0, y0, x1 - x0, y1 - y0, .62)];
    };
  }, { KAMERA, OLCEK });
  return q;
}

/** Bütün namazların planlarında geçen kareler, ikişer atlayarak. */
const kullanilan = q => q.evaluate(() => {
  const R = window.rehber, S = R.S, P = R.sahne().insan.parca, aralik = new Map(), ek = (x, y) => aralik.set([Math.min(x, y), Math.max(x, y)].join(), 1);
  document.querySelector('#namazsec').click(); const ids = new Set([...document.querySelectorAll('#namazliste [data-n]')].map(d => d.dataset.n)); R.kapat();
  for (const id of ids) for (let s = 0; s < 4; s++) for (const imam of [false, true]) for (const yetisme of [0, 2, 3, 4, 5]) for (const sayma of ['tesbih', 'parmak']) for (const t of ['kucuk', 'buyuk']) {
    Object.assign(S, { imam, sayma, tesbihat: t }); try { R.kur(id, s); S.yetisme = yetisme; R.kur(id, s); } catch { S.yetisme = 0; break; } // bu namazın o bölümü yok
    for (const { p } of R.H.a) { p.yol.forEach(([x, y]) => ek(x, y)); ek(p.dur[0], p.dur[0]); if (p.don) ek(...p.don); }
  }
  ek(P.say.a, P.say.son); ek(P.cek.a - 1, P.cek.a + 12);
  const kare = new Set(); for (const k of aralik.keys()) { const [x, y] = k.split(',').map(Number); for (let i = x; i <= y; i++) if (i % 2 === 0 || i === x || i === y) kare.add(i); }
  const parca = Object.entries(P).filter(([ad]) => ad !== 'dogrul' && ad !== 'sal').sort((a, b) => a[1].a - b[1].a);
  return [...kare].sort((a, b) => a - b).map(i => [i, parca.findLast(([, p]) => p.a <= i)?.[0] || 'niyet']);
});

(async () => {
  const tarayici = await chromium.launch();
  for (const cins of process.argv[2] ? [process.argv[2]] : ['erkek', 'kadin']) {
    const sayfalar = await Promise.all([1, 2, 3].map(() => sayfa(tarayici, cins))), liste = await kullanilan(sayfalar[0]);
    const gruplar = Object.keys(KAMERA), parcalar = [], sonuc = new Array(liste.length); let konum = 0, sira = 0;
    const yaz = b64 => { const b = Buffer.from(b64, 'base64'); parcalar.push(b); konum += b.length; return [konum - b.length, b.length]; };
    await Promise.all(sayfalar.map(async q => { while (sira < liste.length) { const n = sira++, [no, p] = liste[n], g = PARCA[p] || 'genis'; sonuc[n] = [no, gruplar.indexOf(g), ...await q.evaluate(([g, no]) => window.cek(g, no), [g, no])]; } }));
    const zemin = []; for (const g of gruplar) zemin.push(yaz(await sayfalar[0].evaluate(([g, y]) => window.zemin(g, y), [g, ZEMIN])));
    const kare = sonuc.map(([no, g, x, y, w, h, b]) => [no, g, x, y, w, h, ...yaz(b)]);
    const bas = Buffer.from(JSON.stringify({ m: { veri: [0, 'ham', konum] }, olcek: OLCEK, yer: ZEMIN, kamera: Object.values(KAMERA), zemin, kare })), n = Buffer.alloc(4); n.writeUInt32LE(bas.length);
    const cikti = gzipSync(Buffer.concat([n, bas, ...parcalar]), { level: 1 });
    writeFileSync(path.join(KOK, `tv/rehber/kare-${cins}.bin`), `(window.V3B=window.V3B||{})["kare-${cins}"]="${cikti.toString('base64')}";`);
    console.log(cins, kare.length, 'kare', (cikti.length / 1048576).toFixed(1), 'MB'); await Promise.all(sayfalar.map(q => q.close()));
  }
  await tarayici.close();
})();
