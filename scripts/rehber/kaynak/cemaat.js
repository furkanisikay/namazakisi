// Cemaat sahnesi: kim nerede durur, imam ne yapar, kim ne kadar geriden gelir. Yerler metre, kişiye göre; kıble -y yönünde.
// Saf düzeni: Diyanet İlmihali I, s. 273-274 (cemaat imamın arkasında; önce erkekler, en arkada kadınlar).
import { plan } from './klip.js';
const ARA = .78, SAF = 1.55; // omuz omuza duran iki kişinin ve iki safın arası
const IMAM = { gomlek: 0x33433f, pantolon: 0x26302e };
const ERKEK = [{ gomlek: 0xb7ab95, takke: 0xd8d2c4 }, { gomlek: 0x9fb0b4, takke: 0xb9c2c2 }], KADIN = [{ elbise: 0x8d8078, ortu: 0xd6c8b8 }, { elbise: 0x77718a, ortu: 0xc9c2d2 }];
/** Kişi safın pencere tarafındaki ucundadır: kamera onu hiçbir zaman başkasının arkasında bırakmaz. */
export function yerlesim(H, S, { erkek, kadin }) {
  const k = H.cins === 'kadin', yetisen = !!S.yetisme && H.tur < 2, hutbe = H.b.id === 'hutbe', es = [], on = k ? 2 * SAF : SAF;
  es.push({ kim: 'imam', insan: erkek, x: -ARA, y: -on, renk: IMAM, boy: 1.01, don: hutbe ? Math.PI : 0 });
  [[-ARA, .975, .02], [-2 * ARA, 1.03, -.025]].forEach(([x, boy, don], i) => es.push({ kim: 'erkek', insan: erkek, x, y: -(on - SAF), renk: ERKEK[i], boy, don }));
  if (k && !yetisen) [[-ARA, 1.02, -.02], [-2 * ARA, .97, .025]].forEach(([x, boy, don], i) => es.push({ kim: 'kadin', insan: kadin, x, y: 0, renk: KADIN[i], boy, don }));
  return { ad: [H.cins, yetisen, hutbe].join(), ayri: k || yetisen, hutbe, yer: [ARA, on - 1.15], en: .9, onden: !k, es };
}
export const KAMERA = { erkek: { kam: [62, 12, 8], secde: [66, 16, 8.8], hedef: [-.45, -.82, .72], yana: -.16 }, kadin: { kam: [120, 15, 9.8], secde: [120, 17, 10.8], hedef: [-.5, -1.35, .7], yana: -.12 } };
/** i. kişinin imamdan ne kadar geride olduğu (saniye): adımdan adıma küçük fark eder, sıfıra inmez. */
export const gecikme = (i, no) => .5 + .1 * i + .12 * (((no * 37 + i * 61) % 17) / 17);
/** İmamın hareketi kişininkinden ayrıysa (kadın figürü, sonradan yetişen) adım adım planı. */
export function imamPlani(P, adimlar) {
  const ayrilis = adimlar.findIndex(a => a.yap === 'imamSelam'), oturan = adimlar.some(a => a.ad === 'imamlaOturus');
  return plan(P, adimlar).map((p, i) => {
    const a = adimlar[i];
    if (ayrilis < 0 || (i < ayrilis && !oturan && i > 1 && a.klip[0] !== 'kiyam')) return { ...p, bas: a.hareketBas, hiz: a.p.sure ? p.sure / a.p.sure : 1, donBas: a.donBas };
    // sonradan yetişen: imam yetişilen duruşta bekler; ayrılırken selamını verir, sonra oturur
    if (i === ayrilis) { const s = plan(P, [{ klip: ['kade'] }, { klip: ['selam_sag', 'selam_sol'] }])[1]; return { ...s, bas: 0, hiz: 1, donBas: s.sure + .3 }; }
    return duran(i > ayrilis || oturan ? P.kade : P.kiyam);
  });
}
/** Kıpırdamadan durulan duruş: soluk alıp verir, adım değişse de sürer. */
export const duran = d => ({ yol: [], once: d.y, dur: [d.y, d.b], sonra: [d.y, d.b], don: null, sure: 0, bas: 0, hiz: 1, donBas: Infinity });
