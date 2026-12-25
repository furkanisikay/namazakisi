// Seçilen bölümün adımları: hareket planı, okunan satırlar ve süreleri. Sayfanın görünen kısmından bağımsızdır.
import { adimlariKur, NAMAZLAR } from '../../../src/core/rehber/namazlar';
import { ANLAM_PARCALARI, OKUMALAR, satirSesi } from '../../../src/core/rehber/okumalar';
import { ayar, doldur, M, okunus } from './metin.js';
import { oku } from './sahne.js';

let ayet = { ar: {}, meal: null };
/** Âyet paketi: Arapça bütün dillerde aynı, meal arayüz dilinde (yoksa boş). */
export async function ayetleriAc(adres) { const { ar, meal } = await oku('ayetler', adres, true); ayet = { ar, meal: meal[ayar.dil] || null }; }
export const mealKunye = () => ayet.meal && `${ayet.meal.baslik} (${ayet.meal.surum})`;

// anlam satır satır değil okumanın sonunda verilir; besmele ve sûrelerde her âyetin meali kendi altındadır
const satir = s => { const ar = s.ayet ? ayet.ar[s.ayet] : s.ar; return { ar, ok: okunus(ar, s.tr), an: s.ayet ? ayet.meal?.ayetler[s.ayet] || '' : '', ses: satirSesi(s), harf: s.tr.length }; };
export const okuma = id => ({ satirlar: OKUMALAR[id].map(satir), anlam: (ANLAM_PARCALARI[id] || [id]).map(k => M.anlam[k] || '').join(/[。！]$/.test(M.anlam.tekbir) ? '' : ' ') });

export function niyet(namaz, b, uyan) {
  const N = M.niyet, bol = N.bolumler[b.id], ad = ayar.kucuk[namaz] || (namaz === 'cuma' && M.namaz.cuma);
  const m = b.id === 'vitir' ? N.vitir : bol && ad ? doldur(N.vakit, { namaz: ad, bolum: bol }) : N[namaz] || N.nafile;
  return uyan ? `${m}, ${N.imam}` : m;
}
export const uyanMi = (b, S) => b.imam === 'hep' || (b.imam === 'olur' && !!S.imam);

/** adım: { …Adim, no, satirlar: [{ o, k, tur, bas, son, ses }], okuBas, okuSon } — süreler saniye, adımın başından */
export function bolumKur(namaz, sira, S) {
  return adimlariKur(namaz, sira, S).map((a, no) => ({ ...a, no, okumalar: a.oku.map(o => ({ ...o, ...okuma(o.id) })) }));
}
/** Hareketin süresi belli olunca satırların zamanı yazılır. Ses varsa gerçek süreyi ses belirler, bu yalnız sessiz akışın temposudur. */
export function zamanla(a, p) {
  let t = a.durus === 'sehadet' ? 0 : p.sure; a.satirlar = []; a.okuBas = t; a.gecis = [];
  a.okumalar.forEach((o, i) => {
    if (o.gecis) { o.satirlar.forEach((s, k) => a.gecis.push({ o: i, k, tur: 0, bas: 0, son: Math.max(p.sure, 1), ses: s.ses })); return; }
    for (let tur = 0; tur < (o.kez || 1); tur++) o.satirlar.forEach((s, k) => { if (k < (o.bastan || 0)) return; const son = t + Math.max(o.kez > 9 ? .9 : 1.3, s.harf / 12); a.satirlar.push({ o: i, k, tur, bas: t, son, ses: s.ses }); t = son; });
  });
  if (!a.satirlar.length) t += a.durus === 'niyet' ? 4 : 1.2;
  if (a.yap) t = Math.max(t, a.okuBas + 4.5); // imama uyarken okunan azdır, ne yapılacağını okuyacak kadar durur
  a.okuSon = t; // “illallâh” derken parmak iner: ilk satırın son beşte biri
  a.donBas = p.don ? (a.durus === 'sehadet' ? a.satirlar[0].son * .8 : t) : Infinity; a.son = Math.max(t, p.don ? a.donBas + (p.don[1] - p.don[0]) / 30 : 0) + .4;
}
export { NAMAZLAR };
