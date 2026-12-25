// Uygulama köprüsünden gelen `ayar`: { veri: {oda,erkek,kadin,ayetler}, tema, saklanan, dil, rtl, yazi, rakamlar, metin, adlar, kucuk, simdi: {id,saat}, namaz, konu, camide, tesrik: [vakit], sesler, ses, kabul, hata, kapat, yeniden }
import { OKUMA_ADLARI } from '../../../src/core/rehber/okumalar';
import { okunusSec } from '../../../src/core/rehber/okunus';
export const RN = window.ReactNativeWebView, ayar = JSON.parse(RN?.injectedObjectJson?.() || '{}'), M = ayar.metin;
const h = document.documentElement; h.lang = ayar.dil; h.dir = ayar.rtl ? 'rtl' : 'ltr';
// sayfadaki sabit yazılar: data-m içeriğe, data-ma ekran okuyucu adına
const bul = y => y.split('.').reduce((o, k) => o[k], { ...M, ...ayar });
for (const d of document.querySelectorAll('[data-m]')) d.textContent = bul(d.dataset.m);
for (const d of document.querySelectorAll('[data-my]')) d.placeholder = bul(d.dataset.my);
for (const d of document.querySelectorAll('[data-ma]')) d.setAttribute('aria-label', bul(d.dataset.ma));
// Urduca (Nestalik) ve iPhone'da N'Ko uygulamanın kendi dosyasıyla çizilir: [normal, kalın]. Ölçüm yazı tipini bekler; açılamazsa sistem yazısı kalır
const tipler = (ayar.yazi || []).map((yol, i) => { const f = new FontFace('Rehber', `url(${yol})`, { weight: i ? '600 900' : '400 500' }); document.fonts.add(f); return f.load(); });
if (tipler.length) h.style.setProperty('--ozel', 'Rehber');
export const yaziHazir = Promise.allSettled(tipler);

export const rakam = x => String(x).replace(/\d/g, d => ayar.rakamlar?.[d] || d);
/** Yer tutucuları doldurur; sayılar arayüz dilinin rakamıyla yazılır. */
export const doldur = (m, o) => m.replace(/\{(\w+)\}/g, (t, k) => k in o ? (typeof o[k] === 'number' ? rakam(o[k]) : o[k]) : t);
export const okunus = (ar, tr) => okunusSec(ayar.dil, M.secim.anlam, ar, tr);
export const namazAdi = id => ayar.adlar[id] || M.namaz[id];
export const bolumAdi = (namaz, b) => M.bolum[b.id] || (b.id === 'vitir' ? ayar.adlar.vitir : b.id === 'tesbihat' ? M.namaz.tesbihat : b.id === 'dua' ? M.ad.dua : namazAdi(namaz));
/** Okunanın adı: Türkçede yerleşik adı, öbür dillerde Arapça adının okunuşu, Arap harfli dilde Arapçası */
export const adOku = (tr, ar) => okunus(ar, tr) || ar.replace(/[\u064b-\u0652\u0670]/g, '');
export const okumaAdi = id => { const a = OKUMA_ADLARI[id]; return a && adOku(...a); };
export function adimAdi(a) {
  const k = a.ad || a.durus, n = /^(zait|tekbir)(\d)$/.exec(k); if (n) return doldur(n[1] === 'zait' ? M.ad.zait : M.ad.siraliTekbir, { n: +n[2] });
  if (k === 'hutbe') return M.bolum.hutbe; if (k === 'ayaktaSelamSag') return M.ad.selamSag; if (k === 'ayaktaSelamSol') return M.ad.selamSol;
  return M.ad[k] || okumaAdi(k === 'rabbena' ? 'rabbenaAtina' : k);
}
