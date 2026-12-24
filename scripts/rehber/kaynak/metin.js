// Uygulama köprüsünden gelen `ayar`: { veri: {oda,erkek,kadin}, tema, saklanan, dil, rtl, yazi?, metin, rekat: [1., 2.], mezhep, ses, hata, kapat, yeniden }
export const RN = window.ReactNativeWebView, ayar = JSON.parse(RN?.injectedObjectJson?.() || '{}'), M = ayar.metin;
const h = document.documentElement; h.lang = ayar.dil; h.dir = ayar.rtl ? 'rtl' : 'ltr';
// sayfadaki sabit yazılar: data-m içeriğe, data-ma ekran okuyucu adına
const bul = y => y.split('.').reduce((o, k) => o[k], { ...M, ...ayar });
for (const d of document.querySelectorAll('[data-m]')) d.textContent = bul(d.dataset.m);
for (const d of document.querySelectorAll('[data-ma]')) d.setAttribute('aria-label', bul(d.dataset.ma));
// sistemde yazı tipi olmayan dil (iPhone'da N'Ko) uygulamanın dosyasıyla çizilir
if (ayar.yazi) { const f = new FontFace('Rehber', `url(${ayar.yazi})`); document.fonts.add(f); f.load().catch(() => {}); h.style.setProperty('--ozel', 'Rehber'); }
