#!/usr/bin/env node
/**
 * Duvar kâğıdı anlarının (namazda, camide, cuma, cuma çıkışı, iftar, bayram) ayetleri: Arapçası Tanzil'den,
 * mealleri günün ayeti havuzunun künyelerindeki QuranEnc çevirilerinden → `src/core/data/anAyetleri.ts`.
 * Metinler DEĞİŞTİRİLMEZ. Not numarası ("[1]") bütün dillerde silinir (namaz rehberi gibi); başka işaret taşıyan
 * meal alınmaz, o dilde ayet yalnız Arapça gösterilir. Kurallar: docs/ajan/gunun-ayeti.md
 *
 * Kullanım: node scripts/icerik/an-ayetleri-uret.js && npm run dil:paketle
 */
'use strict';
const fs = require('fs');
const path = require('path');
require('sucrase/register');
const { mealleriIndir } = require('./ayet-mealleri-uret');
const { GUNUN_AYETI_KAYNAKLARI } = require('../../src/core/data/gununAyetiHavuzu');

const TANZIL_URL = 'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true';
/** [sûre, ilk ayet, son ayet] */
const AYETLER = { namazda: [23, 1, 2], camide: [72, 18, 18], cuma: [62, 9, 9], cikis: [62, 10, 10], iftar: [2, 172, 172], bayram: [10, 58, 58] };
const dizi = ([, a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

async function main() {
  const tanzil = await (await fetch(TANZIL_URL, { headers: { 'User-Agent': 'Mozilla/5.0 (namazakisi icerik uretici)' } })).text();
  if (!tanzil.includes(`Version ${GUNUN_AYETI_KAYNAKLARI.ar.surum}`)) throw new Error('Tanzil sürümü havuzunkinden farklı: önce havuzu yenileyin');
  const satirlar = new Map(tanzil.split('\n').map((s) => s.trim().split('|')).filter((s) => s.length === 3).map(([s, a, m]) => [`${s}:${a}`, m]));
  // Tanzil her sûrenin ilk ayetine besmele ekler; besmele Fâtiha'nın ilk ayetinin kendisidir.
  const besmele = satirlar.get('1:1').split(' ').length;
  const ar = (s, a) => (a === 1 ? satirlar.get(`${s}:1`).split(' ').slice(besmele).join(' ') : satirlar.get(`${s}:${a}`));

  const istenen = Object.values(AYETLER).flatMap((k) => dizi(k).map((a) => [k[0], a]));
  const kunyeler = Object.entries(GUNUN_AYETI_KAYNAKLARI.mealler);
  const mealler = {};
  const surumler = {};
  for (let i = 0; i < kunyeler.length; i += 8) {
    const parca = await Promise.all(kunyeler.slice(i, i + 8).map(([d, k]) => mealleriIndir(istenen, { [d]: k.anahtar }, new Set([d]))));
    for (const [d, m] of parca.flatMap(Object.entries)) {
      mealler[d] = m.ayetler;
      surumler[d] = m.surum;
    }
  }
  const veri = Object.fromEntries(
    Object.entries(AYETLER).map(([an, k]) => {
      const [sure, ilk, son] = k;
      const refler = dizi(k).map((a) => `${sure}:${a}`);
      return [an, {
        ref: ilk === son ? refler[0] : `${refler[0]}-${son}`,
        sure,
        ayet: ilk,
        ar: dizi(k).map((a) => ar(sure, a)).join(' '),
        mealler: Object.fromEntries(Object.entries(mealler).filter(([, m]) => refler.every((r) => m[r])).map(([d, m]) => [d, refler.map((r) => m[r]).join(' ')])),
      }];
    })
  );
  const hedef = path.resolve(__dirname, '../../src/core/data/anAyetleri.ts');
  fs.writeFileSync(hedef, `/**
 * ÜRETİLMİŞ DOSYA — elle düzenleme; \`node scripts/icerik/an-ayetleri-uret.js && npm run dil:paketle\`.
 * Duvar kâğıdı anlarının ayetleri. Arapça: Tanzil (CC BY 3.0), mealler: QuranEnc (yayımcı havuzdaki
 * çeviriyle aynı, sürüm aşağıda); birebir. Uygulama bu dosyayı değil \`ayetPaketi\`'ni okur.
 */
export const AN_AYETLERI: Readonly<Record<string, { ref: string; sure: number; ayet: number; ar: string; mealler: Readonly<Record<string, string>> }>> = ${JSON.stringify(veri, null, 2)};

/** İndirilen meallerin QuranEnc sürümü (dil → sürüm). */
export const AN_AYETI_SURUMLERI: Readonly<Record<string, string>> = ${JSON.stringify(surumler)};
`);
  for (const [an, v] of Object.entries(veri)) console.log(an, v.ref, Object.keys(v.mealler).length, 'meal; eksik:', kunyeler.map(([d]) => d).filter((d) => !v.mealler[d]).join(' ') || 'yok');
}
main().catch((e) => { console.error(e); process.exit(1); });
