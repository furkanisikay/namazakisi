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
  await tarayici.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
