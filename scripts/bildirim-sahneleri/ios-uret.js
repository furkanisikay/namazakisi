#!/usr/bin/env node
/**
 * iPhone bildirim resimleri: Android sahneleri (`sahne_*.svg`) + vaktin gökyüzü → `assets/bildirim/*.jpg`.
 *
 * Resimde YAZI YOKTUR: başlık ve cümleyi sistem kendi yazı boyuyla çizer, uzun dilde kart uzamaz.
 * Kapalı bildirim resmin ORTASINDAN kare keser → konu ortada durur.
 *
 * Açılmış bildirimin kartı (`targets/bildirim`) için ayrıca zemini SAYDAM sahne: Android kartındaki
 * gibi sağda durur, sola doğru solar → `targets/bildirim/sahneler/*.webp`.
 *
 * Chromium'lu Playwright ister (proje bağımlılığı değil): `node scripts/bildirim-sahneleri/ios-uret.js`
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const CIKTI = path.join(__dirname, '../../assets/bildirim');
const KART_CIKTISI = path.join(__dirname, '../../targets/bildirim/sahneler');
const [X, Y, EN, BOY] = [120, 30, 240, 160];
const ORTA = X + EN / 2;

/** Android `kart_zemin_*` ve `KartSahnesi.RENKLER` ile aynı: üst, alt, güneş, ufuk. */
const GOK = {
  imsak: ['#171A4A', '#6A4F9C', '#F3A56B', '#1B1740'],
  kusluk: ['#14506F', '#B98245', '#FFE39A', '#2A4034'],
  ogle: ['#0A4870', '#3B97C6', '#FFF0A8', '#0D3B4D'],
  ikindi: ['#7C3209', '#EE9A35', '#FFE2A6', '#4C1D08'],
  aksam: ['#33124C', '#CF4A58', '#FFB36B', '#240B31'],
  yatsi: ['#0A0F2E', '#2B3A83', '#FFF3BF', '#070A20'],
  yesil: ['#0C3D2A', '#3F9E6C', '#FFF0B8', '#08271B'],
  seri: ['#2A0D12', '#A5351F', '#FFB03B', '#1C070A'],
};
const SARI = '#FFE08A';
const GECE = ['imsak', 'aksam', 'yatsi'];

const yerinde = (x, y, s, ic) => `<g transform="translate(${x} ${y})scale(${s})">${ic}</g>`;
const tik = (x, y, r, renk) =>
  `<path d="M${x - r * 0.45} ${y}l${r * 0.32} ${r * 0.36}l${r * 0.6} ${-r * 0.72}" fill="none" stroke="${renk}" stroke-width="${r * 0.24}" stroke-linecap="round" stroke-linejoin="round"/>`;

const yildizlar = [[142, 50], [168, 78], [196, 44], [226, 62], [318, 48], [342, 84], [300, 72], [150, 104]]
  .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 0.8 : 1.3}" fill="#fff" opacity=".85"/>`).join('');

/** Kare kesimin (ortadaki 160 birim) içinde kalmalı, yoksa kapalı bildirimde yarım görünür. */
function gokCismi(gok, dx = 30, y = 54) {
  const x = ORTA + dx;
  if (gok === 'yesil') return '';
  if (GECE.includes(gok)) return yerinde(x, y, 1, '<path d="M4 -13A13 13 0 1 0 13 4.5A10.4 10.4 0 0 1 4 -13Z" fill="#FFF3BF"/>');
  return `<circle cx="${x}" cy="${y}" r="24" fill="${GOK[gok][2]}" opacity=".25"/><circle cx="${x}" cy="${y}" r="15" fill="${GOK[gok][2]}"/>`;
}

function cami(gok, isikli) {
  const r = GOK[gok][3];
  const minare = [-31, 28].map((a) => `<path d="M${a} 0V-45l1.5 -9l1.5 9V0Z M${a - 1.5} -34h6v2.5h-6z" fill="${r}"/>`).join('');
  const pencere = isikli ? [-13, -3, 7].map((a) => `<path d="M${a} 0v-8a3 3 0 0 1 6 0v8z" fill="#FFD98A"/>`).join('') : '';
  return `<path d="M-22 0V-14H-17C-17 -28 -6 -33 0 -39C6 -33 17 -28 17 -14H22V0Z M-1 -46h2v8h-2z" fill="${r}"/>${minare}${pencere}`;
}

const zemin = (gok) => `<path d="M${X} 176C180 160 210 158 250 157S320 158 360 150V200H${X}Z" fill="${GOK[gok][3]}"/>`;
const manzara = (gok, yol) =>
  (GECE.includes(gok) ? yildizlar : '') + gokCismi(gok) + zemin(gok) + yerinde(ORTA, 159, 1.75, cami(gok, yol || GECE.includes(gok))) +
  (yol ? `<path d="M140 184C180 164 214 186 ${ORTA} 163" fill="none" stroke="${SARI}" stroke-width="4" stroke-linecap="round" stroke-dasharray=".5 8"/>` : '');

/** Takvim yaprağı: sarı blok etkinlik, yeşil tik ondan önce kılınan namaz. */
const takvim = (gok) =>
  (GECE.includes(gok) ? yildizlar : '') + gokCismi(gok, 62, 50) + zemin(gok) +
  `<rect x="194" y="62" width="92" height="98" rx="12" fill="#FFFDF6"/><path d="M194 84V74a12 12 0 0 1 12 -12h68a12 12 0 0 1 12 12v10z" fill="#D9483B"/>` +
  `<path d="M216 54v16M264 54v16" stroke="#FFFDF6" stroke-width="6" stroke-linecap="round"/>` +
  `<path d="M206 98h68M206 146h68" stroke="#D8D3C4" stroke-width="4" stroke-linecap="round"/><rect x="206" y="108" width="68" height="28" rx="6" fill="#F2B632"/>` +
  `<circle cx="284" cy="150" r="20" fill="#1FA365" stroke="#FFFDF6" stroke-width="4"/>${tik(283, 150, 18, '#fff')}`;

const bes = (n) => {
  const daire = [0, 1, 2, 3, 4].map((i) => {
    const [x, y, r] = [ORTA - 58 + i * 29, 112, 12];
    return i < n
      ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${SARI}"/>${tik(x, y, r, '#3B2A00')}`
      : `<circle cx="${x}" cy="${y}" r="${r - 1}" fill="none" stroke="${SARI}" stroke-width="2"/>`;
  }).join('');
  return yildizlar + daire;
};

const alev =
  `<circle cx="${ORTA}" cy="112" r="62" fill="#FF8A2B" opacity=".25"/>` +
  yerinde(ORTA, 168, 2.1,
    '<path d="M0 -50C5 -37 20 -30 20 -12A20 20 0 0 1 -20 -12C-20 -22 -14 -28 -10 -34C-9 -27 -6 -23 -2 -21C-4 -32 -3 -42 0 -50Z" fill="#FF9A2E"/>' +
    '<path d="M0 -26C3 -18 10 -14 10 -6A10 10 0 0 1 -10 -6C-10 -12 -6 -16 -4 -20C-3 -15 -1 -13 1 -13C0 -17 -1 -22 0 -26Z" fill="#FFE45C"/>');

/**
 * Android sahnesi, kenar solması kaldırılmış (iPhone'da resim tek başına durur, yazıya karışmaz).
 * `kay`: sağdaki konu ortaya çekilir. Sahne 360'ta biter: açık havada zemin ve tepeler aynı eğriyle
 * sağa devam ettirilir; oda, avlu ve sokakta (`UZAT`) boşluğa verilen sütun yayılır.
 */
const UZAT = { ogle: X + EN - 0.6, teheccud: X + EN - 0.6, yatsi: X + 0.5, cami: X + 0.5 };
function sahne(ad, kay = 0) {
  const ic = fs.readFileSync(path.join(__dirname, `sahne_${ad}.svg`), 'utf8').replace(/<svg[^>]*>|<\/svg>/g, '').replace('mask="url(#mk)"', '');
  if (!kay) return ic;
  if (!UZAT[ad]) {
    const devam = ic.replace(/H360V/g, 'H460V').replace(/([ ,])360 (\d+)V/g, (_, bas, y) => `${bas}360 ${y}S420 ${y - 8} 460 ${+y + 4}V`);
    return `<g transform="translate(${-kay})">${devam}</g>`;
  }
  return `<svg x="${X + EN - kay - 0.2}" y="${Y}" width="${kay + 0.2}" height="${BOY}" viewBox="${UZAT[ad]} ${Y} .3 ${BOY}" preserveAspectRatio="none">${ic}</svg>` +
    `<g transform="translate(${-kay})">${ic}</g>`;
}

/** Kartın sahnesi (200 x 150 birim): Android resmi aynen, elle çizilen sahne sağa alınmış ve solu soldurulmuş. */
const kartSahnesi = (ad, ic) => {
  const kaynak = path.join(__dirname, `sahne_${ad}.svg`);
  // Ust solma kisaltilir: 38 birimlik gecis hilalin tepesini siliyordu.
  if (fs.existsSync(kaynak)) return fs.readFileSync(kaynak, 'utf8').replace(/width="500" height="375"/, 'width="600" height="450"').replace('y1="20" y2="38"', 'y1="20" y2="26"');
  const [x, y, en] = ad.startsWith('bes') ? [116, -13, 200] : ad.startsWith('takvim') ? [96, 18, 232] : [75, 25, 230];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="${x} ${y} ${en} ${en * 0.75}"><defs>` +
    `<linearGradient id="sol" x1="120" x2="180" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>` +
    `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="260"><rect width="400" height="260" fill="url(#sol)"/></mask></defs>` +
    (ad.startsWith('bes') ? ic : `<g mask="url(#m)">${ic}</g>`) + '</svg>';
};

const RESIMLER = {
  sahur: ['yatsi', sahne('sahur', 46)],
  iftar: ['aksam', sahne('iftar', 56)],
  konum: ['ogle', sahne('konum', 40)],
  cami: ['yesil', sahne('cami', 38)],
  teheccud: ['yatsi', sahne('teheccud', 44)],
  tan: ['imsak', sahne('tan', 52)],
  seri: ['seri', alev],
  ikindi_son: ['ikindi', sahne('ikindi_son', 62)],
  kusluk: ['kusluk', manzara('kusluk')],
  yesil: ['yesil', manzara('yesil')],
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((n) => [`bes_${n}`, ['yatsi', bes(n)]])),
};
for (const v of ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi']) {
  RESIMLER[v] = [v, sahne(v, { imsak: 22, ogle: 46, aksam: 40, yatsi: 52 }[v])];
  RESIMLER[`yol_${v}`] = [v, manzara(v, true)];
  RESIMLER[`takvim_${v}`] = [v, takvim(v)];
}

(async () => {
  fs.mkdirSync(CIKTI, { recursive: true });
  const tarayici = await chromium.launch();
  const sayfa = await tarayici.newPage({ viewport: { width: 1080, height: 720 } });
  for (const [ad, [gok, ic]] of Object.entries(RESIMLER)) {
    await sayfa.setContent(
      `<body style="margin:0;background:linear-gradient(${GOK[gok][0]},${GOK[gok][1]})">` +
      `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="720" viewBox="${X} ${Y} ${EN} ${BOY}">${ic}</svg>`);
    await sayfa.screenshot({ path: path.join(CIKTI, `${ad}.jpg`), type: 'jpeg', quality: 84 });
  }
  fs.mkdirSync(KART_CIKTISI, { recursive: true });
  for (const [ad, [, ic]] of Object.entries(RESIMLER)) {
    const webp = await sayfa.evaluate(async (svg) => {
      const resim = new Image();
      resim.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await resim.decode();
      const tuval = Object.assign(document.createElement('canvas'), { width: 600, height: 450 });
      tuval.getContext('2d').drawImage(resim, 0, 0, 600, 450);
      return tuval.toDataURL('image/webp', 0.86).split(',')[1];
    }, kartSahnesi(ad, ic));
    fs.writeFileSync(path.join(KART_CIKTISI, `${ad}.webp`), Buffer.from(webp, 'base64'));
  }
  await tarayici.close();
})();
