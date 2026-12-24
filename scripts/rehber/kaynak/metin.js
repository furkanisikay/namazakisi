// Uygulama köprüsünden gelen `ayar`: { veri: {oda,erkek,kadin}, tema, saklanan, dil, rtl, yazi, metin, rekat: [1., 2.], mezhep, ses, hata, kapat, yeniden }
export const RN = window.ReactNativeWebView, ayar = JSON.parse(RN?.injectedObjectJson?.() || '{}'), M = ayar.metin;
const h = document.documentElement; h.lang = ayar.dil; h.dir = ayar.rtl ? 'rtl' : 'ltr';
// sayfadaki sabit yazılar: data-m içeriğe, data-ma ekran okuyucu adına
const bul = y => y.split('.').reduce((o, k) => o[k], { ...M, ...ayar });
for (const d of document.querySelectorAll('[data-m]')) d.textContent = bul(d.dataset.m);
for (const d of document.querySelectorAll('[data-ma]')) d.setAttribute('aria-label', bul(d.dataset.ma));
// Urduca (Nestalik) ve iPhone'da N'Ko uygulamanın kendi dosyasıyla çizilir: [normal, kalın]. Ölçüm yazı tipini bekler; açılamazsa sistem yazısı kalır
const tipler = (ayar.yazi || []).map((yol, i) => { const f = new FontFace('Rehber', `url(${yol})`, { weight: i ? '600 900' : '400 500' }); document.fonts.add(f); return f.load(); });
if (tipler.length) h.style.setProperty('--ozel', 'Rehber');
export const yaziHazir = Promise.allSettled(tipler);
