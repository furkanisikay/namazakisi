// Hareket parçaları: figür verisindeki işaretlerden adımların oynatma planı. Kare hızı 30, süreler saniye.
const KAR = 12, ARA = 8; // iki ayrı hareketin karıştığı ve aynı adımda iki parça arasında beklenen kare
// Kendiliğinden geri dönen hareketler: [duruşun başladığı, bittiği kare, geri dönüşü var mı ya da kaçıncı karede bittiği]. Kalanında beden yerine oturunca parça sonuna kadar durulur. selam_sol'un ardından kayıt kesilir, son 4 karesi bozuktur: oynatılmaz.
const TEPE = { niyet: [0, 47], sehadet: [22, 58, 1], selam_sag: [34, 80], selam_sol: [58, 106, 166], aselam_sag: [34, 80], aselam_sol: [58, 106, 160], dua: [48, 118, 1], tesbih: [42, 111], al: [108, 185] };
const TERS = { '-tekbir': 'niyet', '-kiyam': 'tekbir', '-kavme_2': 'ruku_2', '-kalkis3': 'kade' }; // tersten oynayan parçanın vardığı duruş

// parmakla sayma: figür verisinde her TS karede başparmak sıradaki boğuma değer, on temasta el bir tur döner, 11. temas yine ilk boğumdur
export const TS = 12, sayKare = n => Math.min(TS * 11 - 1, TS * (n <= 1 ? n : 1 + (n - 1) % 10));
const sayar = a => a?.durus === 'tesbih' || a?.durus === 'tane';
// tesbih çekme: `al` parçasının TUTUŞ. karesinde el taneyi tutar; `cek` her TS karede bir tane çeker (yarısında tane avuca iner, yarısında başparmak sıradakine döner)
const TUTUS = 54, cekis = x => { const t = Math.floor(x), u = Math.min(1, (x - t) * 2); return t + u * u * (3 - 2 * u); };
/** Çekilen tane sayısı ve elin karesi, zikrin kesirli sayısından. */
export const cek = (P, x) => [cekis(x), P.cek.a - 1 + (x - Math.floor(x)) * TS];
/** Bu karışımda el tesbihi tutuyor mu. */
export const tutar = (P, o) => o.reduce((t, [i, g]) => t + (i >= P.al.a + TUTUS && i < P.cek.a + TS ? g : 0), 0) > .5;

export function parcalar(h) {
  const P = {};
  h.isaret.forEach(([ad, a], i) => { const son = (h.isaret[i + 1]?.[1] ?? h.N) - 1, t = TEPE[ad]; P[ad in P ? ad + '_2' : ad] = t ? { a, y: a + t[0], b: Math.min(a + t[1], son), son: t[2] > 1 ? a + t[2] : son, don: t[2] } : { a, y: h.dingin[i], b: son, son }; });
  // rekâtsız kalkış (tilavet secdesi): eller bağlanmadan yana iner
  const k = P.kalkis, s = P.salma; if (k && s) { const y = Math.round(k.a + (k.y - k.a) * .82); P.dogrul = { a: k.a, y, b: y }; P.sal = { a: s.y - 6, y: s.y, b: s.b }; }
  return P;
}
/** Her adım için: yol (oynatılacak kare aralıkları), dur (okurken gidip gelinen aralık), don (geri dönüş), sure (yolun süresi) */
export function plan(P, adimlar) {
  const ilk = adimlar[0].klip[0] === 'niyet' ? P.niyet : P.kade; // tesbihat, dua ve hutbe otururken başlar
  let dur = [ilk.y, ilk.b], son = ilk.y;
  return adimlar.map((a, i) => {
    const s = { yol: [], once: son, don: null };
    for (const k of a.klip) {
      if (sayar(a) && adimlar[i - 1]?.durus === a.durus) break; // el zaten kalkık, art arda sayılanlarda inip kalkmaz
      const p = P[TERS[k] ? k.slice(1) : k], v = P[TERS[k]]; s.yol.push(v ? [p.y, p.a] : [p.a, p.y]); dur = v ? [v.y, v.b] : [p.y, p.b]; s.don = !v && p.don ? [p.b, p.son] : null;
    }
    if (sayar(a)) { const tane = a.durus === 'tane'; if (!tane) s.say = P.say.a; if (adimlar[i + 1]?.durus !== a.durus) s.don = tane ? [P.al.y, P.al.a] : [P.birak.a, P.birak.son]; }
    s.dur = dur; son = dur[0]; if (s.don) { son = s.don[1]; const v = a.durus === 'ayaktaSelamSol' ? P.niyet : P.kade; dur = [v.y, v.b]; }
    s.sonra = dur; s.kare = s.yol.reduce((t, [x, y]) => t + Math.abs(y - x), 0) + Math.max(0, s.yol.length - 1) * ARA; s.sure = s.kare / 30; return s;
  });
}
const yumusak = x => x * x * (3 - 2 * x);
/** simdi: tek kare ya da örnek listesi; son öğesi hareketin o anki karesidir */
const karis = (once, simdi, k) => {
  const o = Array.isArray(simdi) ? simdi : [[simdi, 1]], w = yumusak(Math.min(1, k / KAR));
  return Math.abs(once - o.at(-1)[0]) < 3 || k >= KAR ? o : [[once, 1 - w], ...o.map(([i, g]) => [i, g * w])];
};
/** Yolun k. karesindeki örnekler; `once`: bir önceki duruşta kalınan kare */
export function yolda(s, k, once) {
  let o = once;
  for (const [x, y] of s.yol) { const n = Math.abs(y - x); if (k <= n) { const i = x + Math.sign(y - x) * k; return Math.abs(o - x) < 3 ? [[i, 1]] : karis(o, i, k); } k -= n; if (k <= ARA) return [[y, 1]]; k -= ARA; o = y; }
  return [[o, 1]];
}
/** Okurken duruş donuk kalmaz: kaydın kendi küçük salınımında yavaşça gidip gelinir. */
export const nefes = ([y, b], t) => y + (b - y) * (.5 - .5 * Math.cos(6.2832 * t / Math.max(4, (b - y) * 2 / 15)));
export { karis };
