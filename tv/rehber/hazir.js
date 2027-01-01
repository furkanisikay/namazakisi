/**
 * Yavaş televizyon yolu: canlı 3B yetişemezse (`hazirAc`) figür hazır çekilmiş karelerden oynar.
 * Kareler `scripts/rehber/kareler.cjs` çıktısıdır; hangi karenin gösterileceğini sayfanın kendi hareket planı söyler,
 * bu yüzden ses, sıra, geri sarma ve yavaş izleme aynı kalır. Yakın bakış canlı çizilir, cemaat çizilmez.
 */
(() => {
  const AYAR = JSON.parse(ReactNativeWebView.injectedObjectJson()), R = () => window.rehber, TUT = 40; // aynı anda açık duran kare
  const t = document.createElement('canvas'), c = t.getContext('2d', { alpha: false }); t.id = 'hazir'; t.hidden = true;
  let veri = null, yuklenen = '', kare = new Map(), zemin = new Map(), son = [], eski = '', ustte = '';
  async function yukle(cins) {
    if (yuklenen === cins) return; yuklenen = cins; const v = await R().oku('kare-' + cins, AYAR.veri['kare-' + cins]); if (yuklenen !== cins) return;
    window.V3B['kare-' + cins] = null; for (const m of [kare, zemin]) { for (const r of m.values()) r.close?.(); m.clear(); }
    v.ham = v.al('veri'); v.sira = v.kare.map(k => k[0]); veri = v; veri.cins = cins; eski = ''; son.length && ciz(son);
  }
  /** Resmi açar; hazır olunca son istenen kare yeniden çizilir. */
  function resim(m, no, [o, n], enCok) {
    const r = m.get(no); if (r) { m.delete(no); m.set(no, r); return r.width ? r : null; }
    const v = veri; m.set(no, {}); createImageBitmap(new Blob([v.ham.subarray(o, o + n)], { type: 'image/webp' })).then(b => {
      if (v !== veri || !m.has(no)) return b.close(); m.set(no, b); for (const [k, x] of m) { if (m.size <= enCok) break; if (k !== no && x.width) { x.close(); m.delete(k); } }
      if (son.some(([k]) => k === no || m === zemin)) ciz(son);
    }, () => m.delete(no));
    return null;
  }
  const yakin = i => { let a = 0, b = veri.sira.length - 1; while (a < b) { const o = (a + b + 1) >> 1; veri.sira[o] <= i + .5 ? a = o : b = o - 1; } return a; };
  /** Karışımın gösterilecek kareleri: en çok iki kare, ağırlığıyla. Sayarken eksi ağırlıklı kareden sonraki, sayan elin karesidir. */
  function sec(o) { const e = o.findIndex(x => x[1] < 0); if (e >= 0) return [[yakin(o[e + 1][0]), 1]]; const [x, g] = o.at(-1), s = yakin(x); return o.length > 1 && g < .95 ? [[yakin(o[0][0]), 1], [s, g]] : [[s, 1]]; }
  function koy([no, g]) {
    const [, grup, x, y, w, h, ...yer] = veri.kare[no], z = resim(zemin, grup, veri.zemin[grup], 2), r = resim(kare, no, yer, TUT); if (!z || !r) return false;
    const v = R().sahne().kam.view, k = t.width / v.width, o = veri.olcek, [zx, zy, zw, zh] = veri.yer, X = a => (a - v.offsetX) * k, Y = a => (a - v.offsetY) * k;
    const d = [X(x / o), Y(y / o), w / o * k, h / o * k]; c.globalAlpha = g; c.save(); // figürün arkasına zemin ikinci kez karışmaz, yoksa geçişte beden saydamlaşır
    if (g < 1) { c.beginPath(); c.rect(0, 0, t.width, t.height); c.rect(...d); c.clip('evenodd'); } c.drawImage(z, X(zx), Y(zy), zw * k, zh * k); c.restore(); c.globalAlpha = g; c.drawImage(r, ...d); return true;
  }
  function ciz(s) {
    son = s; const v = R().sahne().kam.view, en = Math.round(t.clientWidth * Math.min(devicePixelRatio, 1.5)); if (!en) return;
    if (t.width !== en) { t.width = en; t.height = Math.round(en * 540 / 960); eski = ''; }
    const ad = s.map(([n, g]) => n + ':' + g.toFixed(2)) + [v.width, v.offsetX, v.offsetY].map(x => x.toFixed(1)); if (ad === eski) return;
    let oldu = true; for (const [i, x] of s.entries()) if (!i || oldu) oldu = koy(x) && oldu; c.globalAlpha = 1; if (oldu) { eski = ad; ustte = s.at(-1)[0]; }
    const n = s.at(-1)[0], y = typeof ustte === 'number' && n < ustte ? -1 : 1; for (let i = 1; i < 5; i++) { const q = veri.kare[n + y * i]; if (q) resim(kare, n + y * i, q.slice(6), TUT); } // sıradakiler önceden açılır
  }
  const cizer = {
    /** o: gösterilecek kareler; yakın bakışta null, tuval canlı sahneye bırakılır */
    ciz(o) { const h = R().H; yukle(h.cins); t.hidden = !o || veri?.cins !== h.cins; if (!t.hidden) ciz(sec(o)); return !t.hidden; },
    /** İşaretler hazır karenin çekildiği yerden çizilir. */
    kamera(k) { const [[yon, yuk, u], m] = veri.kamera[veri.kare[son.at(-1)[0]][1]], a = yon * Math.PI / 180, e = yuk * Math.PI / 180; k.position.set(m[0] + Math.sin(a) * Math.cos(e) * u, m[1] - Math.cos(a) * Math.cos(e) * u, m[2] + Math.sin(e) * u); k.lookAt(...m); k.updateProjectionMatrix(); k.updateMatrixWorld(); },
  };
  const ac = async () => { if (R().H.cizer) return; document.getElementById('tuval').after(t); await yukle(R().H.cins); R().H.cizer = cizer; R().planla(); ReactNativeWebView.postMessage(JSON.stringify({ tur: 'sakla', anahtar: 'hafif', deger: true })); };
  window.hazirAc = ac;
})();
