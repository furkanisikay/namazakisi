/**
 * Saat sahnelerini resme çevirir: `node scripts/saat/sahne-uret.js`
 * Wear OS → wear/app/src/main/res/drawable-nodpi/sahne_*.webp (200×200 birim, yuvarlak)
 * Apple Watch → targets/saat/sahne/*.jpg|png (164×200 birim)
 * Kaynak `sahne.js`; resimleri elle düzenlemeyin. Halka, yazı, kıble yolu ve minare ışığı
 * resimde DEĞİLDİR, uygulamada çizilir (duruma göre değişirler).
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const S = require('./sahne.js');

const KOK = path.join(__dirname, '..', '..');
const WEAR = path.join(KOK, 'wear/app/src/main/res/drawable-nodpi');
const APPLE = path.join(KOK, 'targets/saat/sahne');

const svg = (vb, ic) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><defs>${S.al()}</defs>${ic}</svg>`;
const parca = {
  // Dikdörtgen seccade: merkez (0,0), yarı en 57, yarı boy 87.
  seccade: () => { S.al(); return svg('-58 -88 116 176', S.duzSec(0, 0, 1, 1)); },
  kabe: () => { S.al(); return svg('-17 -14 34 30', S.kabe(0, 0, 1)); },
  fener: () => { S.al(); return svg('190 560 188 230', S.fener()); },
};

async function main() {
  fs.mkdirSync(WEAR, { recursive: true });
  fs.mkdirSync(APPLE, { recursive: true });
  const tarayici = await chromium.launch();
  const sayfa = await tarayici.newPage();
  const ciz = async (kod, en, boy, tur, kalite) => {
    const b64 = await sayfa.evaluate(async ([k, w, h, t, q]) => {
      const im = new Image();
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(k.replace('<svg ', `<svg width="${w}" height="${h}" `));
      await im.decode();
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(im, 0, 0, w, h);
      return c.toDataURL(t, q).split(',')[1];
    }, [kod, en, boy, tur, kalite]);
    return Buffer.from(b64, 'base64');
  };
  const gok = (v, en) => S.gokyuzu(v, en).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  for (const v of Object.keys(S.V)) {
    fs.writeFileSync(path.join(WEAR, `sahne_${v}.webp`), await ciz(gok(v, 200), 480, 480, 'image/webp', 0.88));
    fs.writeFileSync(path.join(APPLE, `sahne_${v}.jpg`), await ciz(gok(v, 164), 410, 500, 'image/jpeg', 0.86));
  }
  for (const [ad, en, boy] of [['seccade', 232, 352], ['kabe', 136, 120], ['fener', 188, 230]]) {
    const kod = parca[ad]();
    fs.writeFileSync(path.join(WEAR, `sahne_${ad}.webp`), await ciz(kod, en, boy, 'image/webp', 0.92));
    fs.writeFileSync(path.join(APPLE, `sahne_${ad}.png`), await ciz(kod, en, boy, 'image/png'));
  }
  // Kart seçicideki önizlemeler (JPEG: derleme denetimi WebP'nin ölçüsünü okuyamaz): kart her dilde aynı görünsün diye yazı yok, yalnız saat ve işaret.
  const yazi = (x, y, b, m, r = '#fff') => `<text x="${x}" y="${y}" font-size="${b}" font-weight="700" font-family="Roboto,Arimo,sans-serif" text-anchor="middle" fill="${r}">${m}</text>`;
  const yay = (a, b, r, o) => {
    const n = (d) => `${100 + 95 * Math.sin((d * Math.PI) / 180)} ${100 - 95 * Math.cos((d * Math.PI) / 180)}`;
    return `<path d="M${n(a)}A95 95 0 ${b - a > 180 ? 1 : 0} 1 ${n(b)}" fill="none" stroke="${r}" stroke-width="5" stroke-linecap="round" opacity="${o}"/>`;
  };
  const onizleme = async (ad, v, ust) => fs.writeFileSync(
    path.join(WEAR, `${ad}.jpg`),
    await ciz(gok(v, 200).replace('</svg>', `<rect width="200" height="200" fill="#050916" opacity=".4"/>${ust}</svg>`), 400, 400, 'image/jpeg', 0.9),
  );
  await onizleme('bugun_tile_onizleme', 'ogle',
    yay(283, 303, '#9FA8FF', 1) + yay(22, 47, '#FFE07A', 0.35) + yay(56, 84, '#FFB37A', 0.35) + yay(91, 105, '#FF9E9E', 0.35) + yay(112, 276, '#C3A8FF', 0.35)
    + '<circle cx="136" cy="12" r="5" fill="#FFF3CF"/>' + yazi(100, 88, 40, '13:12')
    + '<rect x="56" y="104" width="88" height="42" rx="21" fill="#66BB6A"/><path d="M88 125l8 8 16-17" fill="none" stroke="#05210A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>');
  await onizleme('tile_onizleme', 'ikindi',
    yazi(100, 92, 44, '15:31') + '<rect x="62" y="108" width="76" height="42" rx="14" fill="#101624" opacity=".85"/>' + yazi(100, 126, 15, '17:52') + yazi(100, 143, 15, '19:18'));
  await tarayici.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
