import { Sahne, Insan, oku } from './sahne.js';
import { RN, ayar, M, yaziHazir } from './metin.js';
import { ADIMLAR, isaret } from './adimlar.js';
import { Isaretler } from './isaretler.js';
import { Vector3 } from './uc.js';
import serit_erkek from './duruslar-erkek.webp';
import serit_kadin from './duruslar-kadin.webp';
/* uygulama köprüsü: gelen `ayar` metin.js'te, giden { tur, ... } */
const gonder = m => RN?.postMessage(JSON.stringify(m)), RESIM = { erkek: serit_erkek, kadin: serit_kadin };
function tema(t) { if (!t) return; document.documentElement.dataset.theme = t.koyu ? 'dark' : 'light'; for (const k of ['zemin', 'yazi', 'soluk', 'cizgi']) if (t[k]) document.documentElement.style.setProperty('--' + k, t[k]); }
tema(ayar.tema);
const $ = i => document.getElementById(i), sakin = matchMedia('(prefers-reduced-motion: reduce)').matches, kis = (x, a, b) => Math.min(b, Math.max(a, x));
const H = { cins: ayar.saklanan?.cins === 'kadin' ? 'kadin' : 'erkek', t: 0, bit: 0, adim: 2, oyna: false, akis: false, yavas: false, odak: 'butun' };
const dar = matchMedia('(max-width:859px)'), RTL = ayar.rtl ? -1 : 1; // sağdan sola dilde düğme sütunları yer değiştirir
let sahne, kisi = {}, sinir = [], isler;
const sakla = (anahtar, deger) => gonder({ tur: 'sakla', anahtar, deger });
const I = { acik: true, goz: true, el: true, ayak: false, gov: false, ...ayar.saklanan?.isaretler }; // yön işaretleri: ana düğme ve dört tür
const ikon = (d, dolu) => `<svg viewBox="0 0 24 24" aria-hidden="true" ${dolu ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${d}</svg>`;
const IK = { oynat: ikon('<path d="M8 5.2v13.6c0 .8.9 1.3 1.6.9l10.6-6.8c.6-.4.6-1.3 0-1.7L9.6 4.3C8.9 3.9 8 4.4 8 5.2z"/>', 1), dur: ikon('<rect x="6" y="4.5" width="4.3" height="15" rx="1.2"/><rect x="13.7" y="4.5" width="4.3" height="15" rx="1.2"/>', 1) };

/* yükleme */
const ilerle = o => { $('dolu').style.transform = `scaleX(${o})`; };
const getir = c => kisi[c] ||= oku(c, ayar.veri[c]).then(h => Insan.kur(h, c)).catch(e => { delete kisi[c]; throw e; });
async function baslat() {
  $('perde').hidden = false; $('perde').className = ''; $('perdeyazi').textContent = M.hazirlaniyor; ilerle(.1);
  const sureler = [], olc = () => sureler.push(Math.round(performance.now()));
  try {
    if (!('DecompressionStream' in window)) throw Error('eski');
    isler ||= new Isaretler($('isaret')); sahne ||= new Sahne($('tuval'), {});
    if (!sahne.odaM) await sahne.oda(await oku('oda', ayar.veri.oda));
    olc(); ilerle(.35); const i = await getir(H.cins); olc(); ilerle(.75);
    await yaziHazir; await sec(H.cins, i); boyut(); await sahne.derle(); olc(); ilerle(1); H.hazir = true; git(2, false); $('perde').className = 'kalk'; setTimeout(() => $('perde').hidden = true, 500); devam();
    requestAnimationFrame(() => setTimeout(() => { olc(); gonder({ tur: 'hazir', sureler }); }));
  } catch (e) { console.error(e); $('perde').className = 'hata'; $('perdeyazi').textContent = e.message === 'eski' ? M.guncelle : ayar.hata; }
}
async function sec(c, i) { H.cins = c; sahne.sec(i); document.body.dataset.cins = c; for (const d of document.querySelectorAll('[data-c]')) d.setAttribute('aria-pressed', d.dataset.c === c); const s = i.h.isaret.map(a => a[1]); sinir = ADIMLAR.map((_, k) => [s[k], s[k + 1] - 1]); serit(); sigdir(); }
async function cins(c) {
  if (c === H.cins || H.bekle) return; const d = document.querySelector(`[data-c=${c}]`); H.bekle = c; d.classList.add('bekle');
  dur(); // çizim sürerken yavaş ekran kartı veri yüklemesini aç bırakıyor; yükleme bitene kadar kare durur
  try { const i = await getir(c), [a, b] = sinir[H.adim], r = kis((H.t - a) / (b - a), 0, 1); await sec(c, i); sakla('cins', c); const [x, y] = sinir[H.adim]; H.t = x + r * (y - x); H.bit = H.akis ? sinir.at(-1)[1] : y; yaz(); $('sahne').classList.remove('degis'); void $('sahne').offsetWidth; $('sahne').classList.add('degis'); }
  catch { bildir(ayar.hata); } finally { H.bekle = null; d.classList.remove('bekle'); devam(); }
}
/* yerleşim: metin uzunluğu dilden dile değişir. Dar etiketler sığana kadar küçülür, metin alanı en uzun duruşa göre
   baştan ayrılır (duruş değiştikçe sahne boy değiştirmez) */
const tasar = d => d.scrollWidth > d.clientWidth + 1 || d.scrollHeight > d.clientHeight + 1;
function kucult(d, alt, yazilar = [d]) { for (const y of yazilar) y.style.fontSize = ''; let p = parseFloat(getComputedStyle(yazilar[0]).fontSize); while (p > alt && tasar(d)) { p -= .5; for (const y of yazilar) y.style.fontSize = p + 'px'; } }
const kumanda = () => { const k = document.querySelector('.kumanda'); kucult(k, 10, [...k.children]); };
let olculen = '';
function sigdir() {
  const k = innerWidth + 'x' + innerHeight + H.cins; if (k === olculen || !sinir.length) return; olculen = k;
  const kok = document.documentElement.style, sag = [$('ac'), document.querySelector('.odak')]; kok.setProperty('--sag', 'max-content'); kok.setProperty('--sag', kis(Math.ceil(Math.max(...sag.map(d => d.offsetWidth))), 70, 96) + 'px');
  for (const d of document.querySelectorAll('.sec button,.ek,.odak button')) kucult(d, 10);
  kumanda();
  kucult($('turler'), 11, [...$('turler').children]);
  const ad = [...document.querySelectorAll('.kare .ad')]; for (const d of ad) kucult(d, 10);
  const kutu = document.querySelector('.metin'), b = kutu.cloneNode(true), [h1, o, y] = b.children; b.style.cssText = `position:absolute;visibility:hidden;min-height:0;width:${kutu.clientWidth}px`; b.removeAttribute('aria-live'); kutu.after(b);
  $('anla').style.fontSize = kutu.style.minHeight = ''; let boy, p = parseFloat(getComputedStyle($('anla')).fontSize) + .5;
  do { $('anla').style.fontSize = y.style.fontSize = (p -= .5) + 'px'; boy = 0; for (const a of ADIMLAR) { h1.textContent = a.ad; o.firstChild.textContent = a.oku; o.lastChild.textContent = a.kez ? ' ' + a.kez : ''; for (const c of [a.e, a.k]) for (const m of [c.m, c.el, c.ayak, c.bas]) { y.textContent = m; boy = Math.max(boy, b.offsetHeight); } } } while (dar.matches && p > 14 && boy > innerHeight * .19);
  b.remove(); kutu.style.minHeight = boy + 'px'; const sol = document.querySelector('.sol'); H.bos = [sol.offsetWidth + 22, $('ac').offsetWidth + 20]; if (RTL < 0) H.bos.reverse();
}
let bz; const bildir = m => { $('bildir').textContent = m; $('bildir').hidden = false; clearTimeout(bz); bz = setTimeout(() => $('bildir').hidden = true, 3500); };

/* duruş şeridi ve metin */
function serit() {
  const dg = (a, i) => `<button class="kare" data-i="${i}" aria-label="${a.ad}, ${ayar.rekat[i > 7 ? 1 : 0]}"><span class="res" style="background-image:url(${RESIM[H.cins]});background-position:${i / (ADIMLAR.length - 1) * 100}% 0"></span><span class="ad">${a.ad}</span></button>`;
  $('serit').innerHTML = `<section><h2>${ayar.rekat[0]}</h2><div>${ADIMLAR.slice(0, 8).map((a, i) => dg(a, i)).join('')}</div></section><section><h2>${ayar.rekat[1]}</h2><div>${ADIMLAR.slice(8).map((a, i) => dg(a, i + 8)).join('')}</div></section>`;
}
const metin = () => ADIMLAR[H.adim][H.cins[0]];
let onceki = -1;
function yaz() {
  const a = ADIMLAR[H.adim], m = metin(); $('ad').textContent = a.ad; $('oku').firstChild.textContent = a.oku; $('oku').lastChild.textContent = a.kez ? ' ' + a.kez : ''; const t = H.odak === 'butun' ? m.m : m[H.odak]; if ($('anla').textContent !== t) { $('anla').textContent = t; if (!sakin) $('anla').animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  document.querySelector('[data-o=ayak] span').textContent = a.ayakAd || M.dugme.ayaklar;
  for (const d of document.querySelectorAll('.kare')) { const s = +d.dataset.i === H.adim; d.classList.toggle('secili', s); s ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'); if (s && onceki !== H.adim) { const k = $('serit'), r = d.getBoundingClientRect(), q = k.getBoundingClientRect(); k.scrollTo({ left: k.scrollLeft + r.left - q.left - (q.width - r.width) / 2, top: k.scrollTop + (r.top < q.top || r.bottom > q.bottom ? r.top - q.top - (q.height - r.height) / 2 : 0), behavior: sakin ? 'auto' : 'smooth' }); } }
  onceki = H.adim; if (H.oyna) soyle();
  for (const d of document.querySelectorAll('[data-o]')) d.setAttribute('aria-pressed', d.dataset.o === H.odak);
}
function git(i, oynat = true) { sozlenen = ''; H.adim = i; const [a, b] = sinir[i]; H.t = oynat ? a : pozu(i); H.bit = b; H.akis = false; H.oyna = oynat; if (H.odak === 'butun' || !oynat) kamera(true); else kamera(true); yaz(); dugme(); }
const pozu = i => { const [a, b] = sinir[i]; return ADIMLAR[i].poz ? a + ADIMLAR[i].poz : b - 8; };
function dugme() { if (oynuyor !== H.oyna) gonder({ tur: 'oyna', acik: oynuyor = H.oyna }); $('oynat').innerHTML = (H.oyna ? IK.dur : IK.oynat) + `<span>${H.oyna ? M.dugme.durdur : M.dugme.oynat}</span>`; $('oynat').setAttribute('aria-label', H.oyna ? M.dugme.durdur : M.dugme.oynat); $('yavas').setAttribute('aria-pressed', H.yavas); kumanda(); }
function oynat() { if (H.oyna) H.oyna = false; else { const son = sinir.at(-1)[1]; if (H.t >= son - 1) H.t = 0; H.akis = true; H.bit = son; H.oyna = true; adimBul(); } dugme(); }
function adimBul() { let i = sinir.findIndex(([a, b]) => H.t <= b); if (i < 0) i = sinir.length - 1; if (i !== H.adim) { H.adim = i; if (!H.elle) kamera(); yaz(); } }

/* yön işaretleri */
function isaretYaz(ilk) { $('isaretac').setAttribute('aria-expanded', I.acik); $('turler').inert = !I.acik; for (const d of document.querySelectorAll('[data-y]')) d.setAttribute('aria-pressed', I[d.dataset.y]); if (!ilk) sakla('isaretler', I); }

/* sesli anlatım: cihazın arayüz dilindeki sesi yalnız ne yapılacağını okur, Arapça okunuşları okumaz */
let sozlenen = '', konus = 0, sozNo = 0;
function sesKapat(m) { H.ses = false; konus = 0; gonder({ tur: 'sus' }); $('sesli').setAttribute('aria-pressed', false); if (m) bildir(m); }
function soyle(yine) {
  if (!H.ses) return; const m = metin(), a = ADIMLAR[H.adim], ek = H.odak === 'butun' ? (a.ses || m.m) + ' ' + m.bas : m[H.odak], s = `${a.ad}. ${ek}`, k = H.adim + H.cins + H.odak; if (!yine && k === sozlenen) return; sozlenen = k;
  konus = performance.now(); gonder({ tur: 'soyle', no: ++sozNo, metin: s, yavas: H.yavas });
}
// uygulama, söz bitince (ya da konuşamayınca) haber verir; yarıda kesilen eski sözün haberi sayılmaz
function sozBitti(no, sonuc) { if (no !== sozNo || !H.ses) return; konus = 0; if (sonuc === 'ses-yok') sesKapat(ayar.ses); else if (sonuc === 'hata') sesKapat(ayar.hata); }
// baştan sona oynarken sonraki duruşa anlatım bitince geçilir; ses hiç bitmezse en çok 20 sn beklenir
const okuBekle = t => H.akis && H.ses && konus && performance.now() - konus < 20000 ? Math.min(t, sinir[okunan()][1]) : t, okunan = () => parseInt(sozlenen);

/* kamera: hedef hareketi yumuşak izler, kullanıcı döndürünce açı onda kalır */
const K = { y: 36, e: 6, u: 4.5, hy: 36, he: 6, hu: 4.5, m: new Vector3(0, -.2, .9), hm: new Vector3(), vy: 0, ve: 0, sol: -5 * RTL }, g1 = new Vector3(), g2 = new Vector3();
// hareket sürerken bütün beden, el ve ayak yerine oturunca yakın görünüm
const odak = () => H.odak !== 'butun' && H.oyna && !H.elle && H.t < sahne.insan.h.dingin[H.adim] ? 'butun' : H.odak;
let od = '';
// dar telefonda secdedeki baş soldaki düğmelerin altında kalmasın: figür biraz uzaklaşır ve aşağı iner
const darSecde = () => innerWidth <= 480 && od === 'butun' && ADIMLAR[H.adim].id.startsWith('secde');
function kamera(sifirla) { const a = ADIMLAR[H.adim]; let [y, e, u] = a.kam[od = odak()]; if (darSecde()) u *= 1.2; if (sifirla) H.elle = false; if (H.elle) { K.hu = u * (H.kat || 1); return; } H.kat = 1; let d = y - K.y; d = ((d + 540) % 360) - 180; K.hy = K.y + d; K.he = e; K.hu = u; K.vy = K.ve = 0; }
function hedef() {
  const i = sahne.insan, b = i.h.bas, r = i.h.nok; i.nokta(b, r.bas, g1);
  if (od === 'bas') return K.hm.copy(g1);
  i.nokta(r.elb[0], r.el[0], g2); const e2 = i.nokta(r.elb[1], r.el[1], new Vector3());
  if (od === 'el') { if (ADIMLAR[H.adim].id === 'sehadet') return K.hm.copy(e2); return K.hm.addVectors(g2, e2).multiplyScalar(.5); }
  if (ADIMLAR[H.adim].ayakAd && od === 'ayak') return K.hm.set(0, (g1.y - .1) / 2, .28);
  if (od === 'ayak') { const id = ADIMLAR[H.adim].id; return K.hm.set(0, i.nokta(r.ayb, r.ay, g2).y - .05, id === 'ruku' || id === 'kalkis' ? .38 : .12); }
  K.hm.set(0, g1.y * .5 - .02, Math.max(g1.z * .5, .36) + .04); if (I.acik && I.goz && isler.bakis) K.hm.y = Math.min(K.hm.y, isler.bakis.y * .4); if (darSecde()) K.hm.z += .2; return K.hm; // baktığı yer de kadraja girsin
}
function boyut() { // alttaki düğmeler için sahne biraz yukarı kayar
  sigdir();
  const r = $('sahne').getBoundingClientRect(); if (!r.width) return; sahne.c.setPixelRatio(H.oran ||= Math.min(devicePixelRatio, 2)); sahne.c.setSize(r.width, r.height, false); sahne.kam.aspect = r.width / r.height; dar.matches ? sahne.kam.setViewOffset(r.width, r.height, RTL * -5, 26, r.width, r.height) : sahne.kam.setViewOffset(r.width, r.height, 0, 44, r.width, r.height); 
  if (H.hazir) sahne.c.render(sahne.s, sahne.kam); // boyut değişince tuval silinir; aynı karede çizilmezse sahne bir an kararır
}
let son = 0, sure = 0, say = 0, sira = 0, oynuyor = false;
const dur = () => { cancelAnimationFrame(sira); sira = 0; };
const devam = () => { if (!sira && H.hazir && !H.gizli && !H.bekle) { son = performance.now(); sure = say = 0; sira = requestAnimationFrame(dongu); } };
// ekran görünmüyorken hiç çizilmez, ses susar
function gorunur(g) { H.gizli = !g; if (g) return devam(); dur(); H.oyna = H.akis = false; konus = 0; sozlenen = ''; gonder({ tur: 'sus' }); dugme(); }
function dongu(z) {
  const fark = Math.max(0, z - son) / 1000, dt = Math.min(.1, fark || .016); son = z; sira = requestAnimationFrame(dongu); kare(dt, z / 1000);
  // yavaş cihazda çözünürlük, geciktiği kadar düşer (ilk kareler derleme payı taşıdığı için sayılmaz)
  if (++say > 3) sure += Math.min(.25, fark); if (say >= 45 || sure > 1.5) { const ort = sure / (say - 3); if (ort > .034 && H.oran > 1) { H.oran = Math.max(1, H.oran * kis(Math.sqrt(.033 / ort), .5, .8)); boyut(); } sure = say = 0; }
}
function kare(dt, z) {
  if (H.oyna) { H.t += dt * 30 * (H.yavas ? .4 : 1); if (H.t >= H.bit && !H.akis && !sakin && ADIMLAR[H.adim].id === 'sehadet') H.t = sinir[H.adim][0]; // parmağın kalkışı durdurulana kadar yinelenir
    if (H.t >= H.bit) { H.t = H.bit; H.oyna = false; if (H.akis) H.akis = false; dugme(); } if (H.akis || H.oyna) adimBul(); }
  if (H.oyna) H.t = okuBekle(H.t);
  sahne.insan.kare(H.t, sahne.yerDoku); if (odak() !== od && !H.elle) kamera(); hedef();
  const f = H.ani ? 1 : 1 - Math.exp(-dt * (sakin ? 60 : 4.2)), f2 = H.ani ? 1 : 1 - Math.exp(-dt * 6); K.m.lerp(K.hm, f2);
  if (H.elle) { if (!P.size) { K.y += K.vy * dt; K.e += K.ve * dt; K.vy *= Math.exp(-dt * 5); K.ve *= Math.exp(-dt * 5); } K.u += (K.hu - K.u) * f2; } else { K.y += (K.hy - K.y) * f; K.e += (K.he - K.e) * f; K.u += (K.hu - K.u) * f; }
  K.e = kis(K.e, -3, 80); const en = sahne.kam.aspect, u = K.u * (od === 'butun' ? (dar.matches ? kis(1 / en, 1.12, 1.5) : 1.1) : (dar.matches ? 1.25 : 1)), a = K.y * Math.PI / 180, e = K.e * Math.PI / 180;
  const c = sahne.kam; c.position.set(K.m.x + Math.sin(a) * Math.cos(e) * u, K.m.y - Math.cos(a) * Math.cos(e) * u, Math.max(.04, K.m.z + Math.sin(e) * u)); c.lookAt(K.m); if (dar.matches && c.view) { K.sol += ((darSecde() ? -28 + RTL * 6 : (od === 'butun' ? -5 : 30) * RTL) - K.sol) * f; c.view.offsetX = K.sol; } c.updateProjectionMatrix(); sahne.ciz(null, z);
  isler.ciz(sahne.insan, c, I.acik ? I : {}, isaret(H.adim, H.cins[0]), od === 'butun' && H.t >= sahne.insan.h.dingin[H.adim] - 1, H.ani || sakin ? 9 : dt, dar.matches ? [...H.bos, $('ipucu').classList.contains('git') ? 66 : 112] : [12, 12, 126]);
  const [x, y] = sinir[H.adim], o = kis((H.t - x) / (y - x), 0, 1); if (!H.tut) $('kaydir').value = o * 1000; $('kaydir').style.setProperty('--o', o * 100 + '%');
}

/* dokunma, fare, klavye */
const P = new Map(), T = $('tuval');
T.addEventListener('pointerdown', e => { T.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); K.vy = K.ve = 0; ipucu(); });
const birak = e => P.delete(e.pointerId); T.addEventListener('pointerup', birak); T.addEventListener('pointercancel', birak);
T.addEventListener('pointermove', e => {
  const o = P.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY];
  if (P.size === 1) { const dx = n[0] - o[0], dy = n[1] - o[1]; if (dx || dy) { H.elle = true; K.y -= dx * .38; K.e += dy * .28; K.vy = -dx * .38 * 22; K.ve = dy * .28 * 22; } }
  else if (P.size === 2) { const d = [...P].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(o[0] - d[0], o[1] - d[1]), b = Math.hypot(n[0] - d[0], n[1] - d[1]); yakin(a / (b || 1)); }
  P.set(e.pointerId, n);
});
function yakin(k) { H.elle = true; const t = ADIMLAR[H.adim].kam[od][2]; K.hu = kis(K.hu * k, .45, 6.5); H.kat = K.hu / t; }
T.addEventListener('wheel', e => { e.preventDefault(); yakin(Math.exp(kis(e.deltaY, -60, 60) * .003)); ipucu(); }, { passive: false });
T.addEventListener('dblclick', () => kamera(true));
setTimeout(() => $('ipucu').classList.add('git'), 7000);
const ipucu = () => { if ($('ipucu').classList.contains('gordu')) return; $('ipucu').classList.add('git', 'gordu'); sakla('ipucu', true); };
if (ayar.saklanan?.ipucu) $('ipucu').classList.add('git', 'gordu');
document.addEventListener('keydown', e => {
  if ($('bilgi').open || !H.hazir || e.ctrlKey || e.metaKey || e.altKey) return; const g = e.target.closest?.('input,button'), k = e.key;
  if (k === ' ' && !g) { e.preventDefault(); oynat(); } else if (e.target === T && k.startsWith('Arrow')) { e.preventDefault(); H.elle = true; if (k === 'ArrowLeft') K.y -= 10; if (k === 'ArrowRight') K.y += 10; if (k === 'ArrowUp') K.e += 6; if (k === 'ArrowDown') K.e -= 6; }
  else if (e.target === T && (k === '+' || k === '-')) yakin(k === '+' ? .88 : 1.14);
});
document.addEventListener('click', e => {
  const a = e.target.closest('a'); if (a) { e.preventDefault(); return gonder({ tur: 'kaynak' }); } // adresi uygulama bilir ve tarayıcıda açar
  const d = e.target.closest('button'); if (!d) return; if (d.id === 'yeniden') return baslat(); if (d.id === 'ac') { $('bilgi').showModal(); return gonder({ tur: 'bilgi', acik: true }); } if (d.id === 'kapat') return $('bilgi').close(); if (!H.hazir) return;
  if (d.dataset.c) cins(d.dataset.c); else if (d.dataset.i) git(+d.dataset.i); else if (d.dataset.o) { H.odak = d.dataset.o; kamera(true); yaz(); soyle(); } else if (d.id === 'oynat') oynat(); else if (d.id === 'tekrar') { d.firstElementChild.animate(sakin ? [] : [{ transform: 'rotate(0)' }, { transform: 'rotate(-360deg)' }], { duration: 500, easing: 'cubic-bezier(.2,.8,.2,1)' }); git(H.adim); } else if (d.id === 'isaretac') { I.acik = !I.acik; if (I.acik && !(I.goz || I.el || I.ayak || I.gov)) I.goz = true; isaretYaz(); } else if (d.dataset.y) { I[d.dataset.y] = !I[d.dataset.y]; if (!(I.goz || I.el || I.ayak || I.gov)) I.acik = false; isaretYaz(); }
  else if (d.id === 'sesli') { if (H.ses) return sesKapat(); H.ses = true; d.setAttribute('aria-pressed', true); soyle(true); } else if (d.id === 'yavas') { H.yavas = !H.yavas; dugme(); if (H.yavas && !H.oyna) git(H.adim); }
});
$('bilgi').addEventListener('close', () => gonder({ tur: 'bilgi', acik: false }));
$('bilgi').addEventListener('click', e => { if (e.target === $('bilgi')) $('bilgi').close(); });
$('kaydir').addEventListener('pointerdown', () => { H.tut = true; }); addEventListener('pointerup', () => { H.tut = false; });
$('kaydir').addEventListener('input', e => { if (!H.hazir) return; H.oyna = H.akis = false; const [a, b] = sinir[H.adim]; H.t = a + e.target.value / 1000 * (b - a); dugme(); });
new ResizeObserver(() => H.hazir && boyut()).observe($('sahne'));
isaretYaz(true); dugme(); if (!ayar.ses) $('sesli').hidden = $('sesbilgi').hidden = true; // telefonlarda bu dilin sesi yok
window.rehber = { gorunur, sozBitti, tema, kapat: () => $('bilgi').close(), H, K, git, kare, kamera }; // uygulama ilk dördünü çağırır, kalanı denemeler için
gonder({ tur: 'acildi' }); baslat();
