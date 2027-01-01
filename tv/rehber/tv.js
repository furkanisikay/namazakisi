/**
 * Televizyon katmanı: telefondaki 3B rehber sayfasını (`assets/rehber/sayfa.html`) kumandayla sürer.
 * `ui/RehberEkrani.kt` sayfa yüklenince `tv.css` ile birlikte takar; sayfanın motoru ve metinleri aynı kalır.
 * Kotlin → `tvRehber.tus(tuş, basılı)`, `ac(namaz, bölüm, tür)`, `durus(ad)`; katman → `{ tur: 'tv', olay: 'acik' | 'cik' }`.
 * Yerleşim 960×540 nokta: metin solda, figür sağda; sağdan sola dillerde yerleri değişir, figür aynalanmaz.
 */
(() => {
  const AYAR = JSON.parse(ReactNativeWebView.injectedObjectJson()), M = AYAR.metin, T = AYAR.tv, RTL = AYAR.rtl, gonder = olay => ReactNativeWebView.postMessage(JSON.stringify({ tur: 'tv', olay })), rakam = x => String(x).replace(/\d/g, n => AYAR.rakamlar?.[n] || n), $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], B = document.body, R = () => window.rehber, H = () => R().H;
  const BEY = ['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi'], svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const OYNAT = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2v13.6c0 .8.9 1.300 1.600.9l10.600-6.800c.6-.4.6-1.300 0-1.700L9.600 4.300C8.900 3.900 8 4.400 8 5.200z"/></svg>', DUR = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.500" width="4.300" height="15" rx="1.200"/><rect x="13.700" y="4.500" width="4.300" height="15" rx="1.200"/></svg>';
  const IK = { ust: svg('<path d="M6 15l6-6 6 6"/>'), alt: svg('<path d="M6 9l6 6 6-6"/>'), yan: svg('<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>'), soru: $('#yanildim i').innerHTML, ses: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9.200a4 4 0 0 1 0 5.600M18.200 6.500a8 8 0 0 1 0 11"/>'), sessiz: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'), yakin: svg('<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L20 20M10.500 8v5M8 10.500h5"/>'), yavas: svg('<circle cx="12" cy="13" r="8"/><path d="M12 13V8.500M9.500 2.500h5"/>'), kisi: svg('<circle cx="12" cy="8" r="3.600"/><path d="M5.500 20a6.500 6.500 0 0 1 13 0"/>'), bas: svg('<path d="M4 12a8 8 0 1 0 2.500-5.800M4 4v4.500h4.500"/>') };
  const ad = id => M.namaz[id] || AYAR.adlar?.[id] || id, rk = n => rakam(M.rekatSayi.replace('{n}', n));
  // odaklanınca figür o konunun duruşuna geçer
  const POZ = { sehiv: 'secde', tilavet: 'secde', tesbihat: 'tesbih', tesrik: 'tesbih', hutbe: 'dinle' };
  B.insertAdjacentHTML('beforeend', `<div id="golge"></div><div id="rekat"></div><div id="tvk"><div id="m-sec"><div id="ust"></div><div id="kah"><p class="u"></p><h1></h1><p class="n"></p></div><div id="bol"></div><div id="sat"><div></div></div></div><div id="m-rekat"><div class="ic"></div></div><div id="m-yanil"><h1>${M.yanilma.baslik}</h1><div id="yl"><div></div></div><div id="yc"></div></div><div id="m-kil"><div id="dug"></div><div id="ipu"></div><div id="yakin"></div></div></div><div id="parla"></div>`);
  B.append($('#panel'), $('#tvk'), $('#parla'), $('#bildir'), $('#perde')); // yazılar koyuluğun üstünde
  let mod = '', r = 1, c = 0, satirlar = [], katalog = {}, bekle = 0, sesAcik = true, seritSon = 0, yer = null, ilkNot = true, cT = {};
  const git = m => { B.dataset.m = mod = m; if (m !== 'kil') B.classList.remove('dugme', 'serit'); };
  const sigdir = (d, boy, enAz) => { d.style.fontSize = boy + 'px'; while (boy > enAz && d.scrollWidth > d.clientWidth + 1) d.style.fontSize = (boy -= 2) + 'px'; }; // uzun dillerde başlık küçülür
  /** Yan yana düğmeler sığana dek birlikte küçülür. */
  const siraSigdir = d => { let b = 1; d.style.setProperty('--b', 1); while (b > .6 && d.scrollWidth > d.clientWidth + 1) d.style.setProperty('--b', b -= .04); };
  const kisitla = (x, a, b) => Math.min(b, Math.max(a, x));

  /* seçim: üstte kim ve nasıl, ortada odaktaki namaz, altta günün vakitleri ve kesik görünen öbür satırlar */
  function topla() { // telefon sayfasının namaz listesi bütün adları ve resimleri zaten üretiyor
    $('#namazsec').click(); katalog = { sira: [] };
    for (const h of $$('#namazliste h3')) katalog.sira.push([h.textContent, [...h.nextElementSibling.children].map(d => ({ id: d.dataset.n || d.dataset.konu, konu: !!d.dataset.konu, ad: d.querySelector('b').textContent, t: d.querySelector('.tepsi').innerHTML }))]);
    for (const d of $$('#namazliste .gok [data-n]')) katalog[d.dataset.n] = d.querySelector('.disk').innerHTML; R().kapat();
  }
  const odakta = () => satirlar[r]?.[c];
  function secimCiz() {
    const s = AYAR.simdi, gun = BEY.map(v => v === 'ogle' && s.id === 'cuma' ? 'cuma' : v).map(v => `<div class="va${v === s.id ? ' si' : ''}" data-id="${v}">${katalog[v === 'cuma' ? 'ogle' : v]}<span><b>${ad(v)}</b><small>${s.saatler[v] || s.saat}</small></span></div>`).join('');
    $('#sat>div').innerHTML = `<section><div id="gun"><svg viewBox="0 0 864 112" preserveAspectRatio="none"><path d="M10 108Q432 -74 854 108"/></svg>${gun}</div></section>` + katalog.sira.map(([h, l]) => `<section><h3>${h}</h3><div class="kar">${l.map(k => `<div class="ka" data-id="${k.id}"${k.konu ? ' data-konu="1"' : ''}><span class="t">${k.t}</span>${k.ad}</div>`).join('')}</div></section>`).join('');
    for (const k of $$('.ka')) { let p = 18; while (p > 13 && (k.scrollHeight > k.clientHeight || k.scrollWidth > k.clientWidth)) k.style.fontSize = --p + 'px'; }
  }
  function ustCiz() {
    const k = H(), kim = ['erkek', 'kadin'].map(x => `<div class="d${k.cins === x ? ' se' : ''}" data-y="cins" data-x="${x}"><span class="r" style="background-image:${$(`.kimres[data-r=${x}]`).style.backgroundImage.replace(/"/g, "'")}"></span>${M.dugme[x]}</div>`).join('');
    const kart = $$('#oku [data-imam]:not([data-yetis])').filter(d => d.classList.contains('kart')), S = R().S, su = S.yetisme ? 2 : S.imam ? 1 : 0;
    $('#ust').innerHTML = `<div class="g">${kim}</div>` + (kart.length > 1 ? `<div class="g">${kart.map(d => `<div class="d${+d.dataset.imam === su ? ' se' : ''}" data-y="imam" data-x="${d.dataset.imam}"><span class="k" style="background-image:${d.querySelector('.res3').style.backgroundImage.replace(/"/g, "'")}"></span>${d.lastElementChild.textContent}</div>`).join('')}</div>` : ''); siraSigdir($('#ust'));
  }
  const bolumler = id => { if (id === 'tesbihat') return Object.entries(M.tesbihatTur).map(([k, v]) => `<div class="d" data-y="tesbihat" data-x="${k}">${OYNAT}${v}</div>`);
    return NAM[id].map((b, i) => `<div class="d" data-y="bolum" data-x="${i}">${OYNAT}${b.ad}${b.r ? ` <small>${NAM[id].length > 1 ? b.r : ''}</small>` : ''}</div>`); };
  const NAM = {}; // bölüm adları telefon sayfasındaki çiplerden
  const farz = id => (namOku(id), BEY.includes(id) ? NAM[id].findIndex(b => b.ad === M.bolum.farz) : 0);
  function namOku(id) { if (NAM[id]) return; R().kur(id, 0); $('#namazsec').click(); const l = $$('#namazliste .bolum2 button'); NAM[id] = l.length ? l.map(d => ({ ad: d.firstElementChild.textContent, r: d.querySelector('.pip b')?.textContent || d.querySelectorAll('.pip i').length || 0 })) : [{ ad: M.dugme.basla, r: 0 }]; R().kapat(); }
  function kahraman(id, konu) {
    const s = AYAR.simdi; $('#kah h1').textContent = konu ? (id === 'yanilma' ? M.yanilma.baslik : M.secim.gec) : ad(id); sigdir($('#kah h1'), 62, 34);
    const imamli = R().S.imam || R().S.yetisme;
    $('#kah .u').textContent = id === s.id ? s.suruyor ? s.saat : M.secim.simdi + (s.saat ? `, ${s.saat}` : '') : s.saatler[id] ? s.saatler[id] : '';
    $('#kah .n').textContent = konu ? (id === 'yanilma' ? M.yanilma.tek : M.secim.rukuNot) : imamli && BEY.includes(id) ? T.not : M.not[id] || AYAR.aciklama?.[id] || '';
    $('#kah .n').classList.toggle('uy', !!imamli);
    $('#bol').innerHTML = konu ? `<div class="d" data-y="konu" data-x="${id}">${OYNAT}${M.dugme.basla}</div>` : (namOku(id), bolumler(id).join('')); siraSigdir($('#bol'));
  }
  let gosterilen = '';
  function goster(id, konu, hemen) { // odak gezerken figür sıraya girmesin: durunca değişir
    if (gosterilen === id + !!konu && !hemen) return; gosterilen = id + !!konu; clearTimeout(bekle);
    const is = () => { bekle = 0; const k = H(); k.ses = false; kahraman(id, konu); if (!konu) { R().kur(id, farz(id)); const p = POZ[id], n = p ? k.a.findIndex(a => a.durus === p || a.yap === 'say') : -1; if (n > 0) { R().git(n); k.akis = false; } else k.oyna = false; } ustCiz(); topRow(); odakla(); }; 
    hemen ? is() : bekle = setTimeout(is, 220);
  }
  const topRow = () => { satirlar = [$$('#ust .d'), $$('#bol .d'), $$('.va'), ...$$('.kar').map(k => [...k.children])]; };
  function odakla() {
    for (const d of $$('#m-sec .od')) d.classList.remove('od'); c = kisitla(c, 0, satirlar[r].length - 1); const d = odakta(); d.classList.add('od');
    const geri = d => RTL ? d.parentNode.clientWidth - d.offsetLeft - d.offsetWidth : d.offsetLeft, dip = r > 2 ? $$('#sat section')[r - 2].offsetTop - 12 : 0; $('#sat>div').style.transform = `translateY(${-dip}px)`;
    if (r > 2) { const k = d.parentNode, son = k.scrollWidth - 864; k.style.transform = `translateX(${(RTL ? 1 : -1) * kisitla(geri(d) - 360, 0, Math.max(0, son))}px)`; }
    if (r > 1) { cT[r] = c; goster(d.dataset.id, d.dataset.konu); }
  }
  function secimeDon() { const k = H(); k.akis = k.oyna = false; R().ses.sus?.(0); $('#sirada').hidden = true; if (k.odak !== 'butun') $('#butun').click(); git('sec'); gosterilen = ''; goster(k.namaz in NAM ? k.namaz : AYAR.simdi.id, false, true); }
  function basla(id, sira = 0, no = 0) {
    clearTimeout(bekle); bekle = 0; const k = H(); if (k.namaz !== id || k.sira !== sira || k.no !== no || no) R().kur(id, sira, no); k.no = no; k.t = 0; k.ses = sesAcik; k.bitti = false; git('kil'); dugCiz(); R().oynat(); k.akis = true; B.classList.remove('dugme'); ipucuCiz(); seritGoster(5200);
    if (ilkNot) { ilkNot = false; not(T.not); }
  }
  let notT; const not = m => { const d = $('#bildir'); d.textContent = m; d.hidden = false; d.className = 'iyi'; B.classList.add('notlu'); clearTimeout(notT); notT = setTimeout(() => { d.hidden = true; B.classList.remove('notlu'); }, 6000); };
  function sec(d) {
    const { y, x, id, konu } = d.dataset, k = H();
    if (id) return konu ? konuAc(id) : (kesin(id), id === 'tesbihat' ? basla('tesbihat', 0) : basla(id, 0));
    if (y === 'konu') return konuAc(x);
    if (y === 'cins') { $(`#gorunum [data-c=${x}]`).click(); return setTimeout(() => { ustCiz(); topRow(); odakla(); }, 60); }
    if (y === 'imam') { if (x === '2') return rekatAc(); const n = k.namaz; R().S.yetisme = 0; R().S.imam = x === '1'; R().kur(n, farz(n)); k.oyna = false; kahraman(n); ustCiz(); topRow(); return odakla(); }
    const n = simdikiId(); kesin(n);
    if (y === 'tesbihat') { R().S.tesbihat = x; R().kur('tesbihat', 0); return basla('tesbihat', 0); }
    basla(n, +x);
  }
  const simdikiId = () => gosterilen.replace(/(true|false)$/, '');
  const kesin = id => { if (bekle || simdikiId() !== id) goster(id, false, true); };

  /* konular */
  function konuAc(k) { if (k === 'yanilma') yanilAc(false); else rekatAc(); }
  let ry = [], ri = 0;
  function rekatAc() { let k = H(); if (!BEY.includes(k.namaz)) goster(AYAR.simdi.id, false, true); namOku(k.namaz); const s = farz(k.namaz); R().S.yetisme = 0; R().S.imam = true; R().kur(k.namaz, s); k.oyna = false; const n = k.b.rekat; ry = [...Array(n - 1)].map((_, i) => i + 2).concat(n + 1); ri = 0; git('rekat'); rekatCiz(); }
  function rekatCiz() {
    const k = H(), n = k.b.rekat, y = ry[ri], imamla = Math.max(0, n - y + 1);
    $('#m-rekat .ic').innerHTML = `<h1>${M.secim.kacinci}</h1><div class="yo">${ry.map((x, i) => `<div class="d${i === ri ? ' od' : ''}">${x > n ? M.secim.sonRuku : M.rekat.replace(/\{n\}\S*/, m => `<b>${m.replace('{n}', rakam(x))}</b>`)}</div>`).join('')}</div><p class="so">${[...Array(n)].map((_, i) => `<i class="${i < imamla ? 'd1' : ''}"></i>`).join('')}<span>${[[M.secim.uyan, imamla], [M.secim.yalniz, n - imamla]].filter(x => x[1]).map(([a, x]) => `${a}: ${rk(x)}`).join(', ')}</span></p><p class="al">${M.secim.rukuNot}</p>`;
  }
  let yl = [], yi = 0;
  function yanilAc(namazda) {
    const k = H(); k.oyna = k.akis = false; R().ses.sus?.(0); yer = namazda ? { n: k.namaz, s: k.sira, no: k.no } : null; if (!namazda) R().kur('ikindi', 1);
    k.oyna = false; $('#yanildim').click(); yl = []; let h = '', grup = ''; 
    for (const d of $('#yanilmalar').children) { if (d.tagName === 'H3') { h += `<h3>${d.textContent}</h3>`; continue; } h += `<div class="ys">${d.querySelector('summary i').outerHTML}<span>${d.querySelector('summary span').textContent}</span></div>`; yl.push([...d.querySelectorAll('p')].map(p => p.outerHTML).join('')); }
    R().kapat(); $('#yl>div').innerHTML = h; yi = 0; git('yanil'); yanilCiz();
  }
  function yanilCiz() { const l = $$('.ys'); l.forEach((d, i) => d.classList.toggle('od', i === yi)); $('#yc').innerHTML = yl[yi] + (/class="hukum "/.test(yl[yi]) ? `<div class="d"><i class="ok">OK</i>${M.yanilma.goster}</div>` : ''); const t = l[yi].offsetTop, u = $('#yl>div').scrollHeight; $('#yl>div').style.transform = `translateY(${-kisitla(t - 170, 0, Math.max(0, u - 440))}px)`; }

  /* kılarken */
  let di = 0;
  function dugCiz() {
    const k = H(), l = []; if (!$('#yanildim').hidden) l.push(['yanil', IK.soru, M.dugme.yanildim]);
    l.push(['yakin', IK.yakin, M.erisim.yakindan], ['yavas', IK.yavas, M.dugme.yavas, k.yavas], ['ses', k.ses ? IK.ses : IK.sessiz, k.ses ? M.dugme.sesAcik : M.dugme.sesKapali], ['cins', IK.kisi, M.dugme[k.cins === 'erkek' ? 'kadin' : 'erkek']], ['bas', IK.bas, T.bastan]);
    di = kisitla(di, 0, l.length - 1); $('#dug').innerHTML = l.map(([y, i, a, s], n) => `<div class="d${n === di ? ' od' : ''}${s ? ' se' : ''}" data-y="${y}">${i}${a}</div>`).join(''); siraSigdir($('#dug'));
  }
  const ipucuCiz = () => { const say = H().a[H().no]?.yap === 'say'; $('#ipu').innerHTML = (say && !oynuyor() ? `<span><i>OK</i>+1</span>` : `<span><i>OK</i>${oynuyor() ? M.dugme.durdur : M.dugme.oynat}</span>`) + `<span><i>${IK.yan}</i>${M.erisim.duruslar}</span><span><i>${IK.ust}</i>${M.erisim.yakindan}</span><span><i>${IK.alt}</i>${AYAR.ayarlar}</span>`; };
  const oynuyor = () => B.classList.contains('oynuyor'), seritGoster = ms => { B.classList.add('serit'); seritSon = performance.now() + ms; };
  const parla = i => { const p = $('#parla'); p.innerHTML = i; p.classList.remove('p'); void p.offsetWidth; p.classList.add('p'); };
  function yakinSira() { const l = ['butun', 'bas', 'el', 'ayak'], k = H(), y = l[(l.indexOf(k.odak) + 1) % 4]; if (y === 'butun') $('#butun').click(); else $(`.odak [data-o=${y}]`).click(); yakinYaz(); }
  const yakinYaz = () => { const o = H().odak; B.classList.toggle('yakin', o !== 'butun'); if (o !== 'butun') $('#yakin').textContent = $(`.odak [data-o=${o}] span`).textContent; };
  function kilTus(t, tekrar) {
    const k = H(), F = R().F;
    if (B.classList.contains('dugme')) {
      if (t === 'sol' || t === 'sag') { di += t === 'sag' ? 1 : -1; return dugCiz(); } if (t === 'ust' || t === 'geri') return B.classList.remove('dugme');
      if (t === 'tamam' && !tekrar) { const y = $('#dug .od').dataset.y; if (y === 'yanil') return yanilAc(true); if (y === 'yakin') yakinSira(); if (y === 'yavas') $('#gorunum [data-v=yavas]').click(); if (y === 'ses') { $('#sesli').click(); sesAcik = k.ses; } if (y === 'cins') { $(`#gorunum [data-c=${k.cins === 'erkek' ? 'kadin' : 'erkek'}]`).click(); } if (y === 'bas') { B.classList.remove('dugme'); return basla(k.namaz, k.sira); } dugCiz(); }
      return;
    }
    if (t === 'geri') return k.odak !== 'butun' ? ($('#butun').click(), yakinYaz()) : secimeDon();
    if (t === 'tamam') { if (tekrar) return; const s = $('#sirada'); if (!s.hidden) { s.click(); return; }
      if (k.a[k.no].yap === 'say' && !oynuyor() && k.elsay < 33) { $('.aktif #halka')?.click(); return seritGoster(3000); }
      R().oynat(); parla(oynuyor() ? OYNAT : DUR); ipucuCiz(); return seritGoster(3500); }
    if (t === 'ust' && !tekrar) { yakinSira(); return; }
    if (t === 'alt' && !tekrar) { di = 0; dugCiz(); return B.classList.add('dugme'); }
    if (t !== 'sol' && t !== 'sag') return; const y = t === 'sag' ? 1 : -1; seritGoster(3500);
    if (tekrar) { if (F.hedef === null) { F.akis = k.akis; R().ses.sus?.(0); } const n = kisitla(Math.round(F.hedef ?? F.x) + y, 0, k.g.length - 1); if (Math.abs(n - F.x) < 2.2) F.hedef = n; return; } // basılı tutunca figür ileri geri sarılır
    const g = k.a[k.no].g + y; g >= 0 && g < k.g.length ? R().git(k.g[g].a[0].no) : R().ileri(y);
  }
  function tus(t, tekrar) {
    if (!R()?.H.hazir || !mod) return t === 'geri' && !tekrar && gonder('cik');
    if (RTL) t = { sol: 'sag', sag: 'sol' }[t] || t; // sıralar sağdan sola dizilir
    if (mod === 'kil') kilTus(t, tekrar);
    else if (mod === 'rekat') { if (t === 'geri') return R().S.imam = false, secimeDon(); if (t === 'tamam') { const k = H(); R().S.yetisme = ry[ri]; R().S.imam = true; R().kur(k.namaz, k.sira); basla(k.namaz, k.sira); return; } ri = kisitla(ri + (t === 'sag') - (t === 'sol'), 0, ry.length - 1); rekatCiz(); }
    else if (mod === 'yanil') { if (t === 'geri') { if (!yer) return secimeDon(); R().kur(yer.n, yer.s, yer.no); H().ses = sesAcik; git('kil'); ipucuCiz(); return seritGoster(1e9); } if (t === 'tamam') { if ($('#yc .d')) basla('sehiv', 0); return; } yi = kisitla(yi + (t === 'alt') - (t === 'ust'), 0, yl.length - 1); yanilCiz(); }
    else {
      if (t === 'tamam') { if (!tekrar) { const d = odakta(); d.classList.add('bas1'); setTimeout(() => d.classList.remove('bas1'), 120); sec(d); } return; }
      if (t === 'geri') { if (r === 1) return gonder('cik'); r = 1; c = 0; return odakla(); }
      if (t === 'sol' || t === 'sag') { const n = c + (t === 'sag' ? 1 : -1); if (!satirlar[r][n]) return; c = n; return odakla(); }
      const n = r + (t === 'alt' ? 1 : -1); if (!satirlar[n]?.length) return; r = n; const d = satirlar[r];
      c = r < 2 ? (r ? (R().S.imam && BEY.includes(simdikiId()) ? farz(simdikiId()) : 0) : Math.max(0, d.findIndex(x => x.classList.contains('se')))) : cT[r] ?? (r === 2 ? Math.max(0, d.findIndex(x => x.dataset.id === simdikiId())) : 0); odakla();
    }
  }
  // her karede: figürü sağa al, rekât halkalarını ve şeridi güncelle
  let eski = '', vs = null;
  function kare() {
    requestAnimationFrame(kare); const k = H(), v = R().sahne()?.kam.view, g = mod === 'sec' || mod === 'rekat' ? [1.3, -550, 46] : [1, k.odak === 'butun' ? -205 : -225, 32];
    if (RTL) g[1] = (g[0] > 1 ? 1060 : 960) - 960 * g[0] - g[1]; if (v) { const u = vs ? .12 : 1; vs ||= [...g]; g.forEach((x, i) => vs[i] += (x - vs[i]) * u); v.width = 960 * vs[0]; v.height = 540 * vs[0]; v.offsetX = vs[1]; v.offsetY = vs[2]; }
    B.classList.toggle('sirada', !$('#sirada').hidden); if (mod !== 'kil') return; if (!oynuyor() && $('#sirada').hidden) { if (k.a[k.no].yap !== 'say' || seritSon) B.classList.add('serit'); } else if (performance.now() > seritSon) B.classList.remove('serit');
    const a = k.a[k.no], o = $('#oku .okunan'); // uzun ayet: Arapçası, okunuşu ve anlamı okundukça birlikte akar
    for (const x of $$('#oku .satir')) if (!x.dataset.olcu) { x.dataset.olcu = 1; x.classList.toggle('uzun', x.offsetHeight > 330); }
    if (o?.classList.contains('uzun')) { const [, i, j] = o.dataset.s.split(':').map(Number), s = a.satirlar.find(q => q.o === i && q.k === j); if (s) { const p = kisitla((k.t - s.bas) / (s.son - s.bas) * 1.15 - .1, 0, 1); for (const y of o.children) y.scrollTop = p * (y.scrollHeight - y.clientHeight); } }
    const z = [k.namaz, k.sira, k.tur, a.rekat, a.etiket?.kim, oynuyor(), a.yap === 'say'].join(); if (z === eski) return; eski = z; ipucuCiz();
    $('#oku').classList.toggle('iri', $$('#oku .ar').map(x => x.textContent).join('').length < 90 && !$('#halka')); // kısa dua odanın öbür ucundan okunur
    const n = R().S.yetisme ? 0 : k.b.rekat || 0, e = a.etiket ? M.etiket[a.etiket.kim].replace('{n}', rakam(a.etiket.n)) : a.rekat ? M.rekat.replace('{n}', rakam(a.rekat + (k.tur - 1) * (k.b.rekat || 0))) : ad(k.namaz);
    $('#rekat').innerHTML = [...Array(n)].map((_, i) => `<i class="${i < (a.rekat || 0) ? 'dol' : ''}"></i>`).join('') + `<span${n ? '' : ' style="margin:0"'}>${e}</span>`;
    if (k.bitti && $('#sirada').hidden && !k.akis) { const n = k.namaz; setTimeout(() => { if (mod === 'kil' && H().bitti && H().namaz === n) secimeDon(); }, 4500); }
  }
  const ilkAc = () => { topla(); secimCiz(); git('sec'); goster(AYAR.simdi.id, false, true); r = 1; c = 0; odakla(); kare(); gonder('acik'); };
  const bekleyen = setInterval(() => { if (R()?.H.hazir) { clearInterval(bekleyen); ilkAc(); } }, 60);
  /** Uygulamanın başka ekranından gelen iş: namazı ya da konuyu açar. */
  function ac(id, sira = 0, tur) { if (id === 'yanilma' || id === 'kilinis') return konuAc(id); if (tur) R().S.tesbihat = tur; kesin(id); basla(id, sira); }
  /** Telefonda bakılan duruş: figür o duruşa geçer ve durur. */
  function durus(d) { if (mod !== 'kil') basla(simdikiId(), farz(simdikiId())); const k = H(), l = k.a.map((a, i) => a.durus === d ? i : -1).filter(i => i >= 0), n = l.find(i => i >= k.no) ?? l[0]; if (n !== undefined) { R().git(n); k.akis = false; seritGoster(3500); } }
  window.tvRehber = { tus, ac, durus };
})();
