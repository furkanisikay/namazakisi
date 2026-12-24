// Adımlar. Metinler uygulamanın sözlüğünden gelir (`sozluk/<dil>/rehber.ts > sayfa`); burada yalnız sıra, hangi
// metnin nerede kullanıldığı ve kamera durur. e: erkek, k: kadın. m: ne yapılır. el / ayak / bas: yakından bakınca okunan cümle.
// kam: [yön°, yükseklik°, uzaklık m]; yön 0 karşıdan, 90 pencere yanından, 180 arkadan.
import { M } from './metin.js';
const { ad, oku, kez, yap, el, ayak, bas, isaret: I } = M;
const ikisi = f => ({ e: f('E'), k: f('K') });
const SECDE = {
  oku: oku.secde, kez: kez.ucKere, ayakAd: M.dugme.beden, ...ikisi(c => ({ m: yap.secde, el: el.secde, ayak: ayak['secde' + c], bas: bas.secde })),
  kam: { butun: [62, 12, 3.1], el: [28, 24, 1.25], ayak: [96, 7, 1.7], bas: [48, 5, 1.0] }
};
const RUKU = {
  id: 'ruku', ad: ad.ruku, oku: oku.ruku, kez: kez.ucKere, ...ikisi(c => ({ m: yap['ruku' + c], el: el['ruku' + c], ayak: ayak['ruku' + c], bas: bas['ruku' + c] })),
  kam: { butun: [78, 8, 4.1], el: [50, 10, 1.15], ayak: [70, 8, 1.7], bas: [75, 6, 1.2] }
};
const DURUS = { ayak: ayak.ayakta, bas: bas.ayakta };
const KAVME = { id: 'kavme', ad: ad.kavme, oku: oku.kavme, kez: kez.kavme, e: { ...DURUS, m: yap.kavme, el: el.kavme }, kam: { butun: [48, 6, 4.5], el: [70, 5, 1.6], ayak: [40, 16, 1.4], bas: [40, 3, 1.1] } };
const OTUR = { butun: [48, 10, 3.1], el: [24, 34, 1.25], ayak: [212, 16, 1.35], bas: [35, 3, 1.05] };
const otur = (id, ek, m = yap[id], elM = el.oturus, basM = bas.oturus) => ({ id, ad: ad[id], ...ikisi(c => ({ m, el: elM, ayak: ayak['oturus' + c], bas: basM })), kam: OTUR, ...ek });
const selam = (id, m, ek) => otur(id, { oku: oku.selam, ...ek }, m, el.oturus, bas.selam);
const SECDELER = [{ id: 'secde', ad: ad.secde, ...SECDE }, otur('celse', { oku: oku.tekbir, kez: kez.celse }), { id: 'secde2', ad: ad.secde2, ...SECDE }];
export const ADIMLAR = [
  { id: 'niyet', ad: ad.niyet, oku: ad.niyet, kez: kez.niyet, e: { ...DURUS, m: yap.niyet, el: el.serbest }, kam: KAVME.kam },
  { id: 'tekbir', ad: ad.tekbir, oku: oku.tekbir, ...ikisi(c => ({ ...DURUS, m: yap['tekbir' + c], el: el.tekbir })), kam: { butun: [34, 5, 4.5], el: [26, 4, 1.7], ayak: [40, 16, 1.4], bas: [30, 3, 1.3] } },
  { id: 'kiyam', ad: ad.kiyam, oku: oku.kiyam, ...ikisi(c => ({ ...DURUS, m: yap['kiyam' + c], el: el['kiyam' + c], bas: bas.kiyam })), kam: { butun: [36, 6, 4.5], el: [22, 10, 1.1], ayak: [40, 16, 1.4], bas: [35, 3, 1.1] } },
  RUKU, KAVME, ...SECDELER,
  { id: 'kalkis', ad: ad.kalkis, oku: oku.kiyam2, kez: kez.kalkis, ...ikisi(c => ({ m: yap.kalkis, el: el['kalkis' + c], ayak: ayak.kalkis, bas: bas.ayakta })), kam: { butun: [62, 8, 4.5], el: [22, 10, 1.1], ayak: [70, 10, 1.8], bas: [35, 3, 1.1] } },
  { ...RUKU }, { ...KAVME }, ...SECDELER.map(a => ({ ...a })),
  otur('kade', { oku: oku.kade }),
  otur('sehadet', { oku: oku.sehadet, ses: yap.sehadetSes, poz: 42, kam: { ...OTUR, butun: [-32, 16, 2.4], el: [-60, 24, .9] } }, yap.sehadet, el.sehadet),
  selam('selam_sag', yap.selamSag, { ad: ad.selamSag, kam: { ...OTUR, butun: [-24, 8, 2.9], bas: [-20, 3, 1.05] } }),
  selam('selam_sol', yap.selamSol, { ad: ad.selamSol, poz: 100, kam: { ...OTUR, butun: [24, 8, 2.9], bas: [20, 3, 1.05] } })
];
for (const a of ADIMLAR) a.k ||= a.e;

// Açılıp kapanan işaretler: bakış, göğüs, [tür, taraflar, kısa ad]. Türler sahnedeki noktalar: par parmak, avuc avuç içi, isa şehadet parmağı, ara iki ayak arası, parmak ayak parmağı.
const AYAKTA = { goz: I.secdeYeri, gov: I.gogus, ayak: ['ara', 'LR', I.dortParmak] };
const OTURMA = { goz: I.kucak, gov: I.gogus, el: ['par', 'LR', I.uyluk], e: { ayak: ['parmak', 'R', I.ayakParmak] }, k: { ayak: ['ayak', 'LR', I.sagYanda] } };
const YON = {
  niyet: { ...AYAKTA, el: ['par', 'LR', I.yanda] }, tekbir: { ...AYAKTA, el: ['avuc', 'LR', I.avuc] }, kiyam: { ...AYAKTA, el: ['par', 'R', I.sagUstte] }, kavme: { ...AYAKTA, el: ['par', 'LR', I.yanda] },
  ruku: { goz: I.ayakUstu, ayak: AYAKTA.ayak, e: { el: ['par', 'LR', I.dizKavrar] }, k: { el: ['par', 'LR', I.dizUstte] } },
  secde: { goz: I.burun, onde: true, el: ['par', 'LR', I.bitisik] }, // onde: işaret bedenin altında kalsa da soluklaşmaz
  celse: OTURMA, kade: OTURMA, sehadet: { ...OTURMA, el: ['isa', 'R', I.sehadet] }, selam_sag: { ...OTURMA, goz: I.omuz, gov: I.gogusKalir }
};
YON.kalkis = YON.kiyam; YON.secde2 = YON.secde; YON.selam_sol = YON.selam_sag;
export const isaret = (i, c) => { const y = YON[ADIMLAR[i].id]; return { ...y, ...y[c] }; };
