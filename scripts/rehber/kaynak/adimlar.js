// Duruşlar: hangi metnin nerede kullanıldığı, kamera ve yön işaretleri. Adımların sırası `src/core/rehber/namazlar.ts`'ten,
// metinler uygulamanın sözlüğünden gelir (`sozluk/<dil>/rehber.ts > sayfa`).
// kam: [yön°, yükseklik°, uzaklık m]; yön 0 karşıdan, 90 pencere yanından, 180 arkadan.
import { M } from './metin.js';
const { el, ayak, bas, isaret: I } = M;
const AYAKTA = { ayak: 'ayakta', bas: 'ayakta', kam: { butun: [48, 6, 4.5], el: [70, 5, 1.6], ayak: [40, 16, 1.4], bas: [40, 3, 1.1] } };
const SECDE = { el: 'secde', ayak: 'secde', bas: 'secde', yap: 'secde', kam: { butun: [62, 12, 3.1], el: [28, 24, 1.25], ayak: [96, 7, 1.7], bas: [48, 5, 1.0] } };
const OTUR = { butun: [48, 10, 3.1], el: [24, 34, 1.25], ayak: [212, 16, 1.35], bas: [35, 3, 1.05] };
const otur = (yap, ek) => ({ el: 'oturus', ayak: 'oturus', bas: 'oturus', yap, ...ek, kam: { ...OTUR, ...ek?.kam } });
const selam = (yap, y) => otur(yap, { bas: 'selam', kam: { butun: [y, 8, 2.9], bas: [y * .85, 3, 1.05] } });
const ayaktaSelam = (yap, y) => ({ ...AYAKTA, el: 'serbest', bas: 'selam', yap, kam: { ...AYAKTA.kam, butun: [y, 6, 4.3], bas: [y * .85, 3, 1.05] } });
/** Alan değerleri sözlük anahtarı; erkek ve kadında ayrı olanın sonuna E ya da K gelir. */
export const DURUS = {
  niyet: { ...AYAKTA, el: 'serbest', yap: 'niyet' },
  tekbir: { ...AYAKTA, el: 'tekbir', yap: 'tekbir', kam: { butun: [34, 5, 4.5], el: [26, 4, 1.7], ayak: [40, 16, 1.4], bas: [30, 3, 1.3] } },
  kiyam: { ...AYAKTA, el: 'kiyam', bas: 'kiyam', yap: 'kiyam', kam: { butun: [36, 6, 4.5], el: [22, 10, 1.1], ayak: [40, 16, 1.4], bas: [35, 3, 1.1] } },
  ruku: { el: 'ruku', ayak: 'ruku', bas: 'ruku', yap: 'ruku', kam: { butun: [78, 8, 4.1], el: [62, 10, 2.1], ayak: [70, 8, 1.7], bas: [75, 6, 1.2] } },
  kavme: { ...AYAKTA, el: 'kavme', yap: 'kavme' },
  secde: SECDE, celse: otur('celse'), secde2: { ...SECDE, yap: 'secde2' },
  kalkis: { el: 'kalkis', ayak: 'kalkis', bas: 'ayakta', yap: 'kalkis', kam: { butun: [62, 8, 4.5], el: [22, 10, 1.1], ayak: [70, 10, 1.8], bas: [35, 3, 1.1] } },
  kade: otur('kade'),
  sehadet: otur('sehadet', { el: 'sehadet', kam: { butun: [-32, 16, 2.4], el: [-60, 24, .9] } }),
  selamSag: selam('selamSag', -24), selamSol: selam('selamSol', 24),
  ayaktaSelamSag: ayaktaSelam('ayaktaSelam', -26), ayaktaSelamSol: ayaktaSelam('selamSol', 26),
  dua: otur('dua', { el: 'dua', kam: { butun: [30, 12, 2.8], el: [20, 26, 1.2] } }),
  tesbih: otur('say', { el: 'tesbih', kam: { butun: [-30, 22, 1.95], el: [2, 60, .48] } }) /* avucun içine bakar: hangi boğuma değdiği yandan seçilmez */,
  tane: otur('say', { el: 'tane', kam: { butun: [-30, 16, 1.95], el: [-20, 8, .62] } })
};
export const SIRA = Object.keys(DURUS); // küçük resim şeridindeki yer
const sec = (o, k, c) => o[k + (c === 'kadin' ? 'K' : 'E')] ?? o[k];
export const yapMetni = (a, c) => a.yap === null ? '' : sec(M.yap, a.yap ?? DURUS[a.durus].yap, c);
export const yakinMetni = (durus, odak, c) => sec({ el, ayak, bas }[odak], DURUS[durus][odak], c);
/** Eller yalnız ilk tekbirde kalkık kalır; ek tekbirde ve kunutta adımın sonunda iner ya da bağlanır, işaret ve yakın bakış inilen duruşu anlatır. */
export const bitis = a => (a.durus === 'tekbir' && { '-tekbir': 'niyet', kiyam: 'kiyam' }[a.klip.at(-1)]) || a.durus;
export const secdeMi = d => d === 'secde' || d === 'secde2';

// Açılıp kapanan işaretler: bakış, göğüs, [tür, taraflar, kısa ad]. Türler sahnedeki noktalar: par parmak, avuc avuç içi, isa şehadet parmağı, ara iki ayak arası, say sayan el ve tane tesbih (yalnız yazı, elin üstü kapanmaz), parmak ayak parmağı.
const DIK = { goz: I.secdeYeri, gov: I.gogus, ayak: ['ara', 'LR', I.dortParmak] };
const OTURMA = { goz: I.kucak, gov: I.gogus, el: ['par', 'LR', I.uyluk], e: { ayak: ['parmak', 'R', I.ayakParmak] }, k: { ayak: ['ayak', 'LR', I.sagYanda] } };
const YON = {
  niyet: { ...DIK, el: ['par', 'LR', I.yanda] }, tekbir: { ...DIK, el: ['avuc', 'LR', I.avuc] }, kiyam: { ...DIK, el: ['par', 'R', I.sagUstte] },
  ruku: { goz: I.ayakUstu, ayak: DIK.ayak, e: { el: ['par', 'LR', I.dizKavrar] }, k: { el: ['par', 'LR', I.dizUstte] } },
  secde: { goz: I.burun, onde: true, el: ['par', 'LR', I.bitisik] }, // onde: işaret bedenin altında kalsa da soluklaşmaz
  kade: OTURMA, sehadet: { ...OTURMA, el: ['isa', 'R', I.sehadet] }, selamSag: { ...OTURMA, goz: I.omuz, gov: I.gogusKalir }, dua: { ...OTURMA, el: ['avuc', 'LR', I.avucYukari] }, tesbih: { gov: I.gogus, el: ['say', 'R', I.tesbih] }, tane: { gov: I.gogus, el: ['tane', 'R', I.tane] }
};
YON.kavme = YON.niyet; YON.kalkis = YON.kiyam; YON.secde2 = YON.secde; YON.celse = YON.kade; YON.selamSol = YON.selamSag; YON.ayaktaSelamSag = YON.ayaktaSelamSol = { ...YON.niyet, goz: I.omuz, gov: I.gogusKalir };
export const isaret = (d, c) => ({ ...YON[d], ...YON[d][c[0]] });
