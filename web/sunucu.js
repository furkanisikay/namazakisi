/** Bilgisayar sürümünün sunucusu (Cloudflare Worker): dosyaları R2'den verir, bilinmeyen yolda uygulamayı açar. */
const TUR = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json',
  png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', gif: 'image/gif',
  // Rehberin veri dosyaları betiktir; alan adının tümünde `nosniff` açık olduğu için türü doğru söylenmeli.
  bin: 'text/javascript; charset=utf-8',
  ttf: 'font/ttf', otf: 'font/otf', woff2: 'font/woff2', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg',
};

export default {
  async fetch(istek, ortam, baglam) {
    if (istek.method !== 'GET' && istek.method !== 'HEAD') return new Response(null, { status: 405 });
    const url = new URL(istek.url);
    const yol = decodeURIComponent(url.pathname.slice(1));
    const dosyaMi = /\.\w+$/.test(yol);
    const ad = dosyaMi ? yol : 'index.html';
    // Adı içeriğinden türeyen dosyalar değişmez; kenar önbelleği Safari'nin ses için istediği parçalı (Range) okumayı da karşılar.
    const kalici = /^(_expo\/static|assets)\//.test(ad);
    const onbellek = kalici && (await caches.default.match(istek));
    if (onbellek) return onbellek;

    const nesne = await ortam.DEPO.get(ad);
    if (!nesne) return new Response('Bulunamadı', { status: 404 });
    const yanit = new Response(nesne.body, {
      headers: {
        'Content-Type': TUR[ad.split('.').pop()] ?? 'application/octet-stream',
        'Content-Length': String(nesne.size),
        ETag: nesne.httpEtag,
        'Cache-Control': kalici ? 'public, max-age=31536000, immutable' : 'no-cache',
        'X-Robots-Tag': 'noindex',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
    });
    if (kalici && istek.method === 'GET') {
      if (istek.headers.has('Range')) {
        await caches.default.put(url.href, yanit);
        return (await caches.default.match(istek)) ?? new Response(null, { status: 503 });
      }
      baglam.waitUntil(caches.default.put(url.href, yanit.clone()));
    }
    return yanit;
  },
};
