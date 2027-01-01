/**
 * Açılıştaki seccadenin resimlerini üretir: `node scripts/seccade-uret.cjs` (Playwright + Chromium gerekir).
 * Çıktı `assets/seccade/`: vakit başına kilim (mihrabı saydam) ve rulo, kurulumdaki mihrap dolgusu, bekleme şeridi.
 */
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

// Zemin rengi vakte göre: [ana, koyu, açık, kandil var mı]
const RENKLER = {
  imsak: ['#2b5876', '#1c3d54', '#356a8c', true],
  ogle: ['#17603a', '#12452a', '#1d6b42', false],
  ikindi: ['#94601a', '#6b430f', '#a87024', false],
  aksam: ['#8a2f4b', '#611d33', '#9c3b59', true],
  yatsi: ['#26335f', '#182142', '#314177', true],
};
const KEMER = 'M82 575V276C82 226 140 216 160 184C171 166 178 158 180 142C182 158 189 166 200 184C220 216 278 226 278 276V575Z';
const PUSKUL = 26;

const svg = (w, h, kutu, ic) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${kutu}" preserveAspectRatio="none">${ic}</svg>`;

const cicek = ([x, y, o]) =>
  `<g transform="translate(${x},${y}) scale(${o},${o * 1.3})">${[0, 45, 90, 135, 180, 225, 270, 315]
    .map((d, i) => `<path transform="rotate(${d})" d="M0 -4C7 -12 6 -20 0 -25C-6 -20 -7 -12 0 -4Z" fill="${i % 2 ? '#d79a35' : '#e9dcb8'}"/>`)
    .join('')}<circle r="6" fill="#9d3628"/></g>`;

const kilim = ([h1, h2, h3, kandil]) => `<defs>
<pattern id="a" width="40" height="52" patternUnits="userSpaceOnUse"><rect width="40" height="52" fill="#9d3628"/><path d="M20 3L37 26L20 49L3 26Z" fill="#e9dcb8"/><path d="M20 11L31 26L20 41L9 26Z" fill="${h2}"/><path d="M20 18L26 26L20 34L14 26Z" fill="#d79a35"/><path d="M0 0H8L0 11ZM40 0H32L40 11ZM0 52H8L0 41ZM40 52H32L40 41Z" fill="#d79a35"/></pattern>
<pattern id="b" width="10" height="13" patternUnits="userSpaceOnUse"><path d="M0 0L5 13L10 0Z" fill="#e9dcb8"/></pattern>
<pattern id="c" width="30" height="39" patternUnits="userSpaceOnUse"><rect width="30" height="39" fill="${h1}"/><path d="M15 9L20 19.5L15 30L10 19.5Z" fill="${h3}"/></pattern>
<pattern id="d" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000" opacity=".16"/><rect width="1" height="3" fill="#fff" opacity=".06"/></pattern>
<pattern id="e" width="9" height="26" patternUnits="userSpaceOnUse"><path d="M4.5 0V22" stroke="#d9caa2" stroke-width="3.5" stroke-linecap="round"/></pattern></defs>
<rect y="-24" width="360" height="26" fill="url(#e)" transform="translate(0,-2)"/><rect y="778" width="360" height="26" fill="url(#e)"/>
<g fill-rule="evenodd"><path d="M0 0H360V780H0Z${KEMER}" fill="${h1}"/><path d="M0 0H360V780H0ZM12 15H348V765H12Z" fill="${h2}"/><path d="M0 0H360V780H0ZM10 13H350V767H10Z" fill="url(#b)"/><path d="M14 18H346V762H14ZM54 70H306V710H54Z" fill="#9d3628"/></g>
<rect x="16" y="18" width="40" height="744" fill="url(#a)"/><rect x="304" y="18" width="40" height="744" fill="url(#a)"/>
<rect x="56" y="18" width="248" height="52" fill="url(#a)"/><rect x="56" y="710" width="248" height="52" fill="url(#a)"/>
<path d="M54 70H306V710H54ZM60 78H300V702H60Z" fill="#e9dcb8" fill-rule="evenodd"/>
<path d="M66 86H294V694H66Z${KEMER}" fill="url(#c)" fill-rule="evenodd"/>
${[[101, 132, 0.92], [259, 132, 0.92], [110, 640, 1], [180, 640, 1.15], [250, 640, 1]].map(cicek).join('')}
${kandil ? '<path d="M180 150V170" stroke="#d79a35" stroke-width="2"/><circle cx="180" cy="184" r="19" fill="#ffb300" opacity=".22"/><path d="M172 170H188L192 184Q191 197 180 201Q169 197 168 184Z" fill="#d79a35"/><path d="M175 176H185V190H175Z" fill="#fff3c4"/>' : ''}
<path d="${KEMER}" fill="none" stroke="#e9dcb8" stroke-width="7"/><path d="${KEMER}" fill="none" stroke="#9d3628" stroke-width="2"/>
<path d="M0 0H360V780H0Z${KEMER}" fill="url(#d)" fill-rule="evenodd"/>`;

// Kurulumda mihrabın içi dolu durur (içeri girilecek ekran henüz yok). Rengi öğlenin yeşili.
const mihrap = ([h1, h2]) => `<path d="${KEMER}" fill="${h2}"/><path d="M180 156V268" stroke="#d79a35" stroke-width="2.5"/>
<path d="M168 268H192L197 292Q198 318 180 326Q162 318 163 292Z" fill="#d79a35"/><path d="M172 296H188V308H172Z" fill="#fff0c0"/>
<path d="M180 520L206 468L180 416L154 468Z" fill="${h1}" stroke="#d79a35" stroke-width="3"/><path d="M180 494L193 468L180 442L167 468Z" fill="#9d3628"/>
<path d="${KEMER}" fill="none" stroke="#e9dcb8" stroke-width="7"/><path d="${KEMER}" fill="none" stroke="#9d3628" stroke-width="2"/>`;

const rulo = ([h1, h2]) => {
  const d = [[0, 3, '#e9dcb8'], [3, 14, h2], [14, 15.5, '#e9dcb8'], [15.5, 20, '#9d3628'], [20, 80, h1], [80, 84.5, '#9d3628'], [84.5, 86, '#e9dcb8'], [86, 97, h2], [97, 100, '#e9dcb8']];
  return `<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-opacity=".6"/><stop offset=".22" stop-opacity="0"/><stop offset=".38" stop-color="#fff" stop-opacity=".33"/><stop offset=".58" stop-opacity="0"/><stop offset="1" stop-opacity=".73"/></linearGradient><clipPath id="k"><rect width="372" height="58" rx="7"/></clipPath></defs>
<g clip-path="url(#k)">${d.map(([a, b, r]) => `<rect x="${a * 3.72}" width="${(b - a) * 3.72 + 0.4}" height="58" fill="${r}"/>`).join('')}<rect width="372" height="58" fill="url(#g)"/></g>`;
};

const dokuma = `<rect width="170" height="60" fill="#12452a"/>${[0, 1, 2, 3, 4, 5]
  .map((i) => `<g transform="translate(${i * 28 + 15},30)"><path d="M0 -24L13 0L0 24L-13 0Z" fill="#e9dcb8"/><path d="M0 -14L8 0L0 14L-8 0Z" fill="#9d3628"/></g>`)
  .join('')}`;

const TAM = `0 ${-PUSKUL} 360 ${780 + 2 * PUSKUL}`;
const isler = { mihrap: [720, 1664, TAM, mihrap(RENKLER.ogle)], dokuma: [510, 180, '0 0 170 60', dokuma] };
for (const [ad, r] of Object.entries(RENKLER)) {
  isler[`kilim-${ad}`] = [720, 1664, TAM, kilim(r)];
  isler[`rulo-${ad}`] = [744, 116, '0 0 372 58', rulo(r)];
}

(async () => {
  const tarayici = await chromium.launch();
  const sayfa = await tarayici.newPage();
  for (const [ad, [w, h, kutu, ic]] of Object.entries(isler)) {
    const veri = await sayfa.evaluate(async ([kaynak, w2, h2]) => {
      const im = new Image();
      im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(kaynak)}`;
      await im.decode();
      const c = Object.assign(document.createElement('canvas'), { width: w2, height: h2 });
      c.getContext('2d').drawImage(im, 0, 0);
      return c.toDataURL('image/webp', 0.5).split(',')[1];
    }, [svg(w, h, kutu, ic), w, h]);
    writeFileSync(join(__dirname, '..', 'assets', 'seccade', `${ad}.webp`), Buffer.from(veri, 'base64'));
  }
  await tarayici.close();
})();
