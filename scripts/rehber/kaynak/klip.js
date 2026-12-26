// Hareket parçaları: figür verisindeki işaretlerden adımların oynatma planı. Kare hızı 30, süreler saniye.
const KAR = 12, ARA = 8; // iki ayrı hareketin karıştığı ve aynı adımda iki parça arasında beklenen kare
// Kendiliğinden geri dönen hareketler: [duruşun başladığı, bittiği kare, geri dönüşü var mı ya da kaçıncı karede bittiği]. Kalanında beden yerine oturunca parça sonuna kadar durulur. selam_sol'un ardından kayıt kesilir, son 4 karesi bozuktur: oynatılmaz.
const TEPE = { niyet: [0, 47], sehadet: [22, 58, 1], selam_sag: [34, 80], selam_sol: [58, 106, 166], aselam_sag: [34, 80], aselam_sol: [58, 106, 160], dua: [48, 118, 1] };
const TERS = { '-tekbir': 'niyet', '-kiyam': 'tekbir', '-kavme_2': 'ruku_2', '-kalkis3': 'kade' }; // tersten oynayan parçanın vardığı duruş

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
  return adimlar.map(a => {
    const s = { yol: [], once: son, don: null };
    for (const k of a.klip) { const p = P[TERS[k] ? k.slice(1) : k], v = P[TERS[k]]; s.yol.push(v ? [p.y, p.a] : [p.a, p.y]); dur = v ? [v.y, v.b] : [p.y, p.b]; s.don = !v && p.don ? [p.b, p.son] : null; }
    s.dur = dur; son = dur[0]; if (s.don) { son = s.don[1]; const v = a.durus === 'ayaktaSelamSol' ? P.niyet : P.kade; dur = [v.y, v.b]; }
    s.sonra = dur; s.kare = s.yol.reduce((t, [x, y]) => t + Math.abs(y - x), 0) + Math.max(0, s.yol.length - 1) * ARA; s.sure = s.kare / 30; return s;
  });
}
const yumusak = x => x * x * (3 - 2 * x), karis = (once, simdi, k) => Math.abs(once - simdi) < 3 || k >= KAR ? [[simdi, 1]] : [[once, 1 - yumusak(k / KAR)], [simdi, yumusak(k / KAR)]];
/** Yolun k. karesindeki örnekler; `once`: bir önceki duruşta kalınan kare */
export function yolda(s, k, once) {
  let o = once;
  for (const [x, y] of s.yol) { const n = Math.abs(y - x); if (k <= n) { const i = x + Math.sign(y - x) * k; return Math.abs(o - x) < 3 ? [[i, 1]] : karis(o, i, k); } k -= n; if (k <= ARA) return [[y, 1]]; k -= ARA; o = y; }
  return [[o, 1]];
}
/** Okurken duruş donuk kalmaz: kaydın kendi küçük salınımında yavaşça gidip gelinir. */
export const nefes = ([y, b], t) => y + (b - y) * (.5 - .5 * Math.cos(6.2832 * t / Math.max(4, (b - y) * 2 / 15)));
export { karis };
