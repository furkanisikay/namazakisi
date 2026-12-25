#!/usr/bin/env node
/**
 * Namaz rehberinde okunan sûre ve ayetler: Arapçası Tanzil'den, mealleri QuranEnc'ten indirilip
 * `assets/rehber/ayetler.bin`'e yazılır (sayfa `<script>` ile yükler, kendi dilini seçer). Metinler
 * DEĞİŞTİRİLMEZ; kaynak ve sürüm sayfanın "Kaynaklar ve notlar"ında görünür. Kurallar: docs/ajan/gunun-ayeti.md
 *
 * Not numarası ("[1]") bütün dillerde silinir: Fâtiha ve kısa sûreler çoğu mealde dipnotludur, elenirse kişi
 * okuduğunun anlamını göremez. Başka işaret taşıyan ayet yine alınmaz.
 *
 * Kullanım: node scripts/icerik/rehber-ayetleri-uret.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { gzipSync } = require('zlib');
const { mealleriIndir, MEALLER } = require('./ayet-mealleri-uret');

const TANZIL_URL = 'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true';
/** `src/core/rehber/okumalar.ts`'teki `ayet` alanları: sûre → ayet sayısı, tek ayetler ayrı. */
const SURELER = { 1: 7, 103: 3, 105: 5, 106: 4, 107: 7, 108: 3, 109: 6, 110: 3, 111: 5, 112: 4, 113: 5, 114: 6 };
// büyük tesbihatın sonunda okunanlar: [sûre, ilk ayet, son ayet]
const ASIRLAR = [[2, 285, 286], [33, 56, 56], [48, 27, 29], [59, 20, 24], [78, 31, 40]];
const AYETLER = [[2, 255], [14, 41], ...ASIRLAR.flatMap(([s, a, b]) => Array.from({ length: b - a + 1 }, (_, i) => [s, a + i])), ...Object.entries(SURELER).flatMap(([s, n]) => Array.from({ length: n }, (_, i) => [Number(s), i + 1]))];

async function main() {
  const tanzil = await (await fetch(TANZIL_URL, { headers: { 'User-Agent': 'Mozilla/5.0 (namazakisi icerik uretici)' } })).text();
  const surum = tanzil.match(/Tanzil Quran Text \(Uthmani, Version ([^)]+)\)/)[1];
  const satirlar = new Map(tanzil.split('\n').map((s) => s.trim().split('|')).filter((s) => s.length === 3).map(([s, a, m]) => [`${s}:${a}`, m]));
  // Tanzil her sûrenin ilk ayetine besmele ekler; besmele Fâtiha'nın ilk ayetinin kendisidir
  const besmele = satirlar.get('1:1').split(' ').length;
  const ar = Object.fromEntries(AYETLER.map(([s, a]) => {
    const m = satirlar.get(`${s}:${a}`);
    return [`${s}:${a}`, a === 1 && s !== 1 ? m.split(' ').slice(besmele).join(' ') : m];
  }));
  const diller = Object.entries({ tr: 'turkish_rwwad', ...MEALLER }), meal = {};
  for (let i = 0; i < diller.length; i += 8) {
    const parca = await Promise.all(diller.slice(i, i + 8).map(([d, k]) => mealleriIndir(AYETLER, { [d]: k }, new Set([d]))));
    for (const p of parca) for (const [d, { surum: s, baslik, ayetler }] of Object.entries(p)) meal[d] = { surum: s, baslik, ayetler };
    console.log(Object.keys(meal).length, '/', diller.length);
  }
  const hedef = path.resolve(__dirname, '../../assets/rehber/ayetler.bin');
  fs.writeFileSync(hedef, `(window.V3B=window.V3B||{})["ayetler"]="${gzipSync(JSON.stringify({ surum, ar, meal }), { level: 9 }).toString('base64')}";`);
  console.log(hedef, Math.round(fs.statSync(hedef).size / 1024), 'KB');
}
main().catch((e) => { console.error(e); process.exit(1); });
