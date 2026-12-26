// Seçilen bölümün adımları: hareket planı, okunan satırlar ve süreleri. Sayfanın görünen kısmından bağımsızdır.
import { adimlariKur, NAMAZLAR } from '../../../src/core/rehber/namazlar';
import { ANLAM_PARCALARI, OKUMALAR, satirSesi } from '../../../src/core/rehber/okumalar';
import { zamanla as zamanlaAdim } from '../../../src/core/rehber/sesAkisi';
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
/** Hareketin süresi belli olunca adımın zamanı yazılır; ses varsa gerçek süreyi ses belirler (`sesAkisi.ts`). */
export const zamanla = (a, p) => Object.assign(a, zamanlaAdim(a, p));
export { NAMAZLAR };
