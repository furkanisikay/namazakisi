import { NAFILELER, NAMAZLAR, SECDE_AYETLERI, VAKITLER, yetismeler } from '../../../src/core/rehber/namazlar';
import { KISA_SURELER } from '../../../src/core/rehber/okumalar';
import { SesAkisi } from '../../../src/core/rehber/sesAkisi';
import { SONRADAN_ARANANLAR, tesbihatArananlar } from '../../../src/core/rehber/namazRehberi';
import { Sahne, Insan, Iz, oku, Tesbih } from './sahne.js';
import { duran, gecikme, imamPlani, KAMERA, yerlesim } from './cemaat.js';
import { RN, ayar, M, yaziHazir, rakam, doldur, namazAdi, bolumAdi, adOku, okumaAdi, adimAdi } from './metin.js';
import { DURUS, SIRA, bitis, isaret, secdeMi, yakinMetni, yapMetni } from './adimlar.js';
import { ayetleriAc, bolumKur, mealKunye, niyet, okuma, uyanMi, zamanla } from './akis.js';
import { cek, karis, nefes, parcalar, plan, sayKare, tutar, yolda } from './klip.js';
import { TUR } from './tesbih.js';
import { Isaretler } from './isaretler.js';
import { Vector3 } from './uc.js';
import serit_erkek from './serit-erkek.webp';
import serit_kadin from './serit-kadin.webp';
import yakin_erkek from './yakin-erkek.webp';
import yakin_kadin from './yakin-kadin.webp';
import k_yalniz_erkek from './kart-yalniz-erkek.webp';
import k_yalniz_kadin from './kart-yalniz-kadin.webp';
import k_imam_erkek from './kart-imam-erkek.webp';
import k_imam_kadin from './kart-imam-kadin.webp';
import k_gec_erkek from './kart-gec-erkek.webp';
import k_gec_kadin from './kart-gec-kadin.webp';
import { gok, karo, SARTLI, SIMDIKI, YANILMA } from './secim.js';
/* uygulama köprüsü: gelen `ayar` metin.js'te, giden { tur, ... } */
const gonder = m => RN?.postMessage(JSON.stringify(m)), RESIM = { erkek: serit_erkek, kadin: serit_kadin }, YAKIN = { erkek: yakin_erkek, kadin: yakin_kadin }, KART = { erkek: [k_yalniz_erkek, k_imam_erkek, k_gec_erkek], kadin: [k_yalniz_kadin, k_imam_kadin, k_gec_kadin] };
const poz = (durus, c = H.cins) => `background-image:url(${RESIM[c]});background-position:${SIRA.indexOf(durus) / (SIRA.length - 1) * 100}% 0`;
function tema(t) { if (!t) return; document.documentElement.dataset.theme = t.koyu ? 'dark' : 'light'; for (const k of ['zemin', 'yazi', 'soluk', 'cizgi']) if (t[k]) document.documentElement.style.setProperty('--' + k, t[k]); }
tema(ayar.tema);
const $ = i => document.getElementById(i), hepsi = s => document.querySelectorAll(s), sakin = matchMedia('(prefers-reduced-motion: reduce)').matches, kis = (x, a, b) => Math.min(b, Math.max(a, x));
const sakla = (anahtar, deger) => gonder({ tur: 'sakla', anahtar, deger }), saklanan = ayar.saklanan || {};
const dar = matchMedia('(max-width:859px)'), RTL = ayar.rtl ? -1 : 1; // sağdan sola dilde düğme sütunları yer değiştirir
// no: adım, t: adımın başından saniye, akis: baştan sona oynuyor, oyna: zaman ilerliyor (akış ya da tek adım), kare: son çizilen kare
const H = { cins: saklanan.cins === 'kadin' ? 'kadin' : 'erkek', namaz: [ayar.namaz, ayar.simdi?.id].find(n => n in NAMAZLAR) || 'sabah', sira: 0, tur: 1, no: 0, t: 0, a: [], g: [], oyna: false, akis: false, yavas: false, odak: 'butun', ses: saklanan.sesli !== false && !ayar.camide };
// kişinin seçimleri; imam saklanmaz: ertesi gün evde tek başına kılan Fâtiha'yı atlamasın. yetisme: imama kaçıncı rekâtta yetişti (0: baştan), vakit: tesbihat tek başına açılınca hangi namazınki (sıradakinden önceki)
const S = { imam: !!ayar.camide, yetisme: 0, sureler: { ...saklanan.sureler }, cenaze: 'erkek', tesbihat: saklanan.tesbihat || 'normal', sayma: saklanan.sayma || 'tesbih', vakit: VAKITLER[((ayar.simdi?.id === 'cuma' ? 1 : Math.max(0, VAKITLER.indexOf(ayar.simdi?.id))) + 4) % 5] };
const G = { ar: true, ok: true, an: true, kulaklik: false, ...saklanan.gorunum }; // Arapça, okunuş, anlam; ses yalnız kulaklıktan
const I = { acik: true, goz: true, el: true, ayak: false, gov: false, ...saklanan.isaretler }; // yön işaretleri: ana düğme ve dört tür
let sahne, kisi = {}, isler;
const cizgi = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`, dolgu = d => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
const IK = { oynat: dolgu('<path d="M8 5.2v13.6c0 .8.9 1.3 1.6.9l10.6-6.8c.6-.4.6-1.3 0-1.7L9.6 4.3C8.9 3.9 8 4.4 8 5.2z"/>'), dur: dolgu('<rect x="6" y="4.5" width="4.3" height="15" rx="1.2"/><rect x="13.7" y="4.5" width="4.3" height="15" rx="1.2"/>') };
// vakitler güneşin gökteki yeriyle, öbür namazlar kendi nesnesiyle tanınır
const UFUK = '<path d="M2.5 18.5h19"/>', gunes = (x, y, b = 1) => `<circle cx="${x}" cy="${y}" r="3.6" fill="currentColor"/>` + (b ? `<path d="M${x} ${y - 6.3}v-1M${x - 5.6} ${y - 3}l-.8-.5M${x + 5.6} ${y - 3}l.8-.5"/>` : ''), KUBBE = '<path d="M4 20v-7c0-4 4.5-5.5 8-9 3.5 3.5 8 5 8 9v7zM12 4V1.800M10 20v-4a2 2 0 0 1 4 0v4"/>';
const NIK = { sabah: UFUK + '<path d="M8.4 18.500a3.6 3.6 0 0 1 7.2 0M12 11.500v-1.500M6.2 14l-1-.8M17.8 14l1-.8M12 3.500v3M10.4 5l1.6-1.600L13.6 5"/>', ogle: UFUK + gunes(12, 9.5), ikindi: UFUK + gunes(16, 12.2), aksam: UFUK + '<path d="M8.4 18.500a3.6 3.6 0 0 1 7.2 0M12 11.500v-1.500M6.2 14l-1-.8M17.8 14l1-.8M12 3v3.500M10.4 5L12 6.6 13.6 5"/>', yatsi: '<path d="M19.5 14.500A8 8 0 0 1 9.5 4.500a8 8 0 1 0 10 10z" fill="currentColor"/>', tesbihat: '<circle cx="12" cy="10" r="6.5" stroke-dasharray=".1 4" stroke-width="3.6"/><path d="M12 17v4.5"/>' };
NIK.vitir = NIK.teheccud = NIK.yatsi; NIK.kusluk = NIK.ikindi; NIK.evvabin = NIK.aksam;
Object.assign(NIK, {
  teravih: '<path d="M12 2.500v2M8.5 8L12 4.5 15.5 8zM8 8h8l1.5 5-2 5h-7l-2-5zM8.5 21h7M12 11.500v3"/>',
  bayram: '<path d="M13.5 4a8.3 8.3 0 1 0 6.8 12.300A7.2 7.2 0 0 1 13.5 4z"/><path d="M18.5 5l.9 1.9 2.1.3-1.5 1.5.35 2.1-1.850-1-1.850 1 .35-2.1-1.5-1.5 2.1-.3z" fill="currentColor" stroke-width="1"/>',
  cenaze: '<path d="M7 19.5V9.5a5 5 0 0 1 10 0v10M3.5 19.5h17M10.5 10h3M10.5 13.5h3"/>',
  abdest: '<path d="M12 3.500c3.6 4.2 5.8 7.2 5.8 10.200a5.8 5.8 0 0 1-11.6 0c0-3 2.2-6 5.8-10.200zM9 14a3 3 0 0 0 3 3"/>',
  yolculuk: '<path d="M4.5 8.500h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM9 8.500V6a1.5 1.5 0 0 1 1.5-1.500h3A1.5 1.5 0 0 1 15 6v2.500M8 8.500v11M16 8.500v11"/>',
  tesrik: '<path d="M4 15.5V9.5l9-4.500v15.500zM13 9.5a3 3 0 0 1 0 6M7 16.5l1 4h2.5l-1-3"/><path d="M18 7.5l2-1.500M19 12.5h2.500M18 17.5l2 1.500"/>',
  sehiv: '<path d="M12 3.500a8.500 8.500 0 1 0 8.500 8.500"/><path d="M20.500 4v5h-5M12 8v4.500l3 2"/>',
  tilavet: '<path d="M12 6.500C10 4.800 7 4.500 3.500 5v13.500c3.500-.5 6.500-.2 8.500 1.500 2-1.700 5-2 8.500-1.500V5C17 4.500 14 4.800 12 6.500zM12 6.500V20M15.500 9h2M15.500 12.500h2"/>',
  kisi: '<circle cx="12" cy="8" r="3.600"/><path d="M5.500 20a6.500 6.500 0 0 1 13 0"/>',
  cemaat: '<circle cx="12" cy="7" r="3"/><path d="M7 14.500a5 5 0 0 1 10 0"/><circle cx="5.500" cy="13.500" r="2.200"/><circle cx="18.500" cy="13.500" r="2.200"/><path d="M2 20.500a3.600 3.600 0 0 1 7 0M15 20.500a3.600 3.600 0 0 1 7 0"/>',
  yanilma: '<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.600 2.300c-.8.400-1.100.900-1.100 1.700M12 16.600v.1"/>',
  gizli: '<path d="M4.500 9.500v5H8l4.500 4v-13L8 9.500zM16 10.200a3 3 0 0 1 0 3.600"/>',
  serbest: '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM15.500 9.200a4 4 0 0 1 0 5.600M18.200 6.500a8 8 0 0 1 0 11"/>',
  dinle: '<path d="M7 9.500a5 5 0 0 1 10 0c0 3-2.500 3.700-2.900 6.200-.3 2-1.300 3.300-3 3.300A2.800 2.800 0 0 1 8.300 16.500M9.800 10a2.200 2.200 0 0 1 4.400 0c0 1.500-1.700 1.800-1.700 3.300"/>',
  kusuf: '<circle cx="12" cy="12" r="8"/><path d="M14.5 4.400a8 8 0 0 0 0 15.200A8 8 0 0 0 14.5 4.400z" fill="currentColor"/>',
});
NIK.istihare = NIK.hacet = NIK.tovbe = '<path d="M11 20.500c-4.5-.5-7-3.5-7.3-8L3.3 8c1.7-.2 2.5.8 2.9 2.500l.6 2.200L11 16zM13 20.500c4.5-.5 7-3.5 7.3-8l.4-4.500c-1.7-.2-2.5.8-2.9 2.500l-.6 2.200L13 16z"/>'; NIK.tesbih = NIK.tesbihat; NIK.parmak = '<path d="M7 13V6.500a1.500 1.500 0 0 1 3 0V11M10 10.500v-6a1.500 1.500 0 0 1 3 0v6M13 10.500v-5a1.500 1.500 0 0 1 3 0V12M16 11V8a1.500 1.500 0 0 1 3 0v6.500a6.500 6.500 0 0 1-6.500 6.500H12a6.500 6.500 0 0 1-5.200-2.600L3.600 14.800a1.500 1.500 0 0 1 2.300-1.900L7 14"/>';
const namazIkon = id => cizgi(NIK[id] || KUBBE);

/* yükleme */
const ilerle = o => { $('dolu').style.transform = `scaleX(${o})`; };
const yuklu = {}, getir = c => kisi[c] ||= oku(c, ayar.veri[c]).then(h => Insan.kur(h, c)).then(i => { i.parca = parcalar(i.h); return yuklu[c] = i; }).catch(e => { delete kisi[c]; throw e; });
async function baslat() {
  $('perde').hidden = false; $('perde').className = ''; $('perdead').innerHTML = ayar.simdi || ayar.namaz ? `<b>${namazAdi(H.namaz)}</b>${ozet(H.namaz)}` : ''; $('perdeyazi').textContent = M.hazirlaniyor; ilerle(.1);
  const sureler = [], olc = () => sureler.push(Math.round(performance.now()));
  try {
    if (!('DecompressionStream' in window)) throw Error('eski');
    isler ||= new Isaretler($('isaret')); sahne ||= new Sahne($('tuval'), {});
    const ayetler = ayetleriAc(ayar.veri.ayetler); if (!sahne.odaM) await sahne.oda(await oku('oda', ayar.veri.oda));
    olc(); ilerle(.35); const i = await getir(H.cins); await ayetler; $('meal').textContent = mealKunye() || ''; olc(); ilerle(.75);
    await yaziHazir; await figur(H.cins, i); const y = ayar.yer; if (y) { H.namaz = y.namaz; S.imam = y.imam; S.yetisme = y.yetisme; } kur(H.namaz, y?.sira || 0, y?.no, y?.tur); boyut(); await sahne.derle(); olc(); ilerle(1); H.hazir = true; sahne.s.background?.set?.('#a98a6e'); $('perde').className = 'kalk'; setTimeout(() => $('perde').hidden = true, 500); kamera(true); devam(); konu(ayar.konu); ayar.konu = null;
    requestAnimationFrame(() => setTimeout(() => { olc(); gonder({ tur: 'hazir', sureler }); }));
  } catch (e) { console.error(e); $('perde').className = 'hata'; $('perdeyazi').textContent = e.message === 'eski' ? M.guncelle : ayar.hata; }
}
function figur(c, i) { H.cins = c; sahne.sec(i); H.P = i.parca; document.body.dataset.cins = c; for (const o of hepsi('.odak i')) o.style.backgroundImage = `url(${YAKIN[c]})`; for (const o of hepsi('.kimres')) o.style.backgroundImage = `url(${KART[o.dataset.r][0]})`; for (const d of hepsi('[data-c]')) d.setAttribute('aria-pressed', d.dataset.c === c); }
async function cins(c) {
  if (c === H.cins || H.bekle) return; const d = document.querySelector(`[data-c=${c}]`); H.bekle = c; d.classList.add('bekle');
  dur(); // çizim sürerken yavaş ekran kartı veri yüklemesini aç bırakıyor; yükleme bitene kadar kare durur
  try { const i = await getir(c), { no, t } = H; figur(c, i); sakla('cins', c); planla(); H.t = t; bagla(no); H.ani_ = true; serit(); grupYaz(); aktifle(); halka(H.elsay); $('sahne').classList.remove('degis'); void $('sahne').offsetWidth; $('sahne').classList.add('degis'); }
  catch { bildir(ayar.hata); } finally { H.bekle = null; d.classList.remove('bekle'); devam(); }
}
const planla = () => { plan(H.P, H.a).forEach((p, i) => { const a = zamanla(H.a[i], H.a[i].p = p); Object.assign(p, { bas: a.hareketBas, hiz: 1, donBas: a.donBas }); }); cemaatKur(); };

/* namaz ve bölüm */
const kac = b => b.aralik || (b.rekat ? String(b.rekat * (b.yinele || 1)) : '');
// bölümün ayrı adı yoksa (vitir, teravih, nafile) namazın adı yinelenmez, yalnız rekât sayısı yazar
const cip = (n, b) => `<span>${b.rekat && bolumAdi(n, b) === namazAdi(n) ? rakam(M.rekatSayi.replace('{n}', kac(b))) : `${bolumAdi(n, b)}${kac(b) && `<b>${rakam(kac(b))}</b>`}`}</span>`, ozet = n => `<span class="cip">${NAMAZLAR[n].filter(b => b.rekat).map(b => cip(n, b)).join('')}</span>`;
// teravih ve evvâbîn ikişer rekât kılınır: aynı bölüm `yinele` kez döner, rekât numarası turla ilerler
const rekatAdi = r => doldur(M.rekat, { n: r + (H.tur - 1) * H.b.rekat }), turVar = () => H.tur < (H.b.yinele || 1);
const rekatYazi = a => a.etiket || (a.rekat && uyanMi(H.b, S)) ? doldur(M.etiket[a.etiket?.kim || 'imam'], { n: a.etiket?.n || a.rekat }) : a.rekat ? rekatAdi(a.rekat) : '';
// imama sonradan yetişmek yalnız ilk selamın rekâtlarını değiştirir
const adimlar = (namaz, sira, tur) => bolumKur(namaz, sira, { ...S, yetisme: tur > 1 ? 0 : S.yetisme, tesrik: !!ayar.tesrik?.includes(namaz) });
/** Bölümü baştan kurar. no: açılacak adım, tur: kaçıncı selamın rekâtları */
function kur(namaz, sira, no = 0, tur = 1) {
  sus(); if (namaz !== H.namaz) S.yetisme = 0; H.namaz = namaz; H.sira = sira; H.tur = tur; H.b = NAMAZLAR[namaz][sira]; H.a = adimlar(namaz, sira, tur); planla(); H.soylendi = new Set(); H.akis = false; H.no = no;
  H.g = []; for (const a of H.a) { const s = H.g.at(-1); if (a.rekat && !a.klip.length && s?.durus === a.durus && s.rekat === a.rekat) s.a.push(a); else H.g.push({ durus: a.durus, rekat: a.rekat, a: [a], ad: grupAdi(a) }); a.g = H.g.length - 1; }
  $('namazad').textContent = namazAdi(namaz); $('namazik').innerHTML = namazIkon(namaz);
  $('bolumler').innerHTML = NAMAZLAR[namaz].length > 1 || H.b.rekat ? NAMAZLAR[namaz].map((b, i) => `<button data-b="${i}" aria-pressed="${i === sira}" aria-label="${bolumAdi(namaz, b)}${b.rekat ? ', ' + rakam(M.rekatSayi.replace('{n}', kac(b))) : ''}"><span>${bolumAdi(namaz, b)}</span>${b.rekat ? `<span class="pip">${b.rekat * (b.yinele || 1) <= 4 ? '<i></i>'.repeat(b.rekat) : `<b>${rakam(kac(b))}</b>`}</span>` : ''}</button>`).join('') : '';
  kucult($('namazad'), 11); const d = document.querySelector('#bolumler [aria-pressed=true]'); if (d) ortala($('bolumler'), d);
  serit(); if (H.ses) gonder({ tur: 'hazirla', ayetler: [...new Set(H.a.flatMap(a => a.satirlar.map(s => s.ses)).filter(s => s.includes(':')))] });
  H.kare = E.kare = D.kare = null; yazilan = -1; H.t = 0; bagla(no); H.ani_ = true; H.oyna = false; if (sahne.insan && H.hazir) kamera(true); yaz();
}
function grupAdi(a) {
  if (!a.rekat || a.ad === 'tesrik' || a.ad === 'imamlaOturus') return adimAdi(a); if (a.durus === 'kade') return H.b.rekat === a.rekat ? M.ad.kade : M.ad.ilkOturus;
  return a.ad && (M.ad[a.ad] || /\d$/.test(a.ad)) ? adimAdi(a) : M.ad[a.durus];
}
function ortala(k, d) { const r = d.getBoundingClientRect(), q = k.getBoundingClientRect(); k.scrollTo({ left: k.scrollLeft + r.left - q.left - (q.width - r.width) / 2, top: k.scrollTop + (r.top < q.top || r.bottom > q.bottom ? r.top - q.top - (q.height - r.height) / 2 : 0), behavior: sakin || !H.hazir ? 'auto' : 'smooth' }); }

/* yerleşim: metin uzunluğu dilden dile değişir, dar etiketler sığana kadar küçülür */
const sigmaz = d => d.scrollWidth > d.clientWidth + 1 || d.scrollHeight > d.clientHeight + 1;
function kucult(d, alt, yazilar = [d], tasar = sigmaz) { for (const y of yazilar) y.style.fontSize = ''; let p = parseFloat(getComputedStyle(yazilar[0]).fontSize); while (p > alt && tasar(d)) { p -= .5; for (const y of yazilar) y.style.fontSize = p + 'px'; } }
// şeritteki duruş adı önce küçülür, yine sığmazsa kartı genişler
function durusAdi(d) { const k = d.parentElement.style; k.minWidth = ''; kucult(d, 11); if (sigmaz(d)) { k.minWidth = '118px'; kucult(d, 10); } }
const kumanda = () => { for (const s of hepsi('.kumanda button>span:last-child')) kucult(s, 10); };
let olculen = '';
// başlık ile rekât düğmesi tek satırda durur: ikinci satır alttaki düğmeleri ekrandan iter
const genis = d => d.scrollWidth > d.clientWidth + 1;
function baslikSigdir() { const b = document.querySelector('.bas'), h = $('ad'), r = $('rek'); b.classList.remove('iki', 'simge', 'sar'); r.style.fontSize = ''; kucult(b, 15, [h], genis); if (genis(b)) kucult(b, 12, [r], genis); if (genis(b)) { h.style.fontSize = ''; b.classList.add('iki'); if (b.offsetHeight > 40 || genis(b)) { b.classList.replace('iki', 'simge'); kucult(b, 12, [h], genis); b.classList.toggle('sar', genis(b)); } } }
function sigdir() {
  const k = innerWidth + 'x' + innerHeight; if (k === olculen) return; olculen = k;
  for (const d of hepsi('.yuzer span')) kucult(d, 10); hepsi('.kare .ad').forEach(durusAdi); baslikSigdir(); kucult($('namazad'), 11); kumanda();
  H.bos = [document.querySelector('.sol').offsetWidth + 22, document.querySelector('.odak').offsetWidth + 20]; if (RTL < 0) H.bos.reverse();
}
let bz; const bildir = (m, iyi) => { const b = $('bildir'); b.textContent = m; b.className = iyi ? 'iyi' : ''; b.hidden = false; clearTimeout(bz); bz = setTimeout(() => b.hidden = true, iyi ? Math.max(5000, m.length * 65) : 3500); };

/* duruş şeridi */
function serit() {
  let y = '', r = -1; H.g.forEach((g, i) => { if (g.rekat !== r) { y += `${i ? '</div></section>' : ''}<section><div>`; r = g.rekat; } y += `<button class="kare" data-g="${i}" aria-label="${g.ad}${g.rekat ? ', ' + rekatYazi(g.a[0]) : ''}"><span class="res" style="${poz(g.durus)}"></span><span class="ad">${g.ad}</span></button>`; });
  $('serit').innerHTML = y + '</div></section>'; hepsi('.kare .ad').forEach(durusAdi); isaretle();
}
function isaretle() { for (const d of hepsi('.kare')) { const s = +d.dataset.g === H.a[H.no].g; if (s !== d.classList.contains('secili')) { d.classList.toggle('secili', s); durusAdi(d.querySelector('.ad')); } s ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'); if (s) ortala($('serit'), d); } }

/* okunacaklar: aynı duruşta art arda okunanlar tek sayfadadır, okunan satır kendiliğinden ortaya gelir */
let yazilan = -1;
const anlam = m => m ? `<p class="an">${m}</p>` : '', ikili = (ad, sec, secili, soru) => `${soru ? `<p class="soru">${soru}</p>` : ''}<div class="ikili s${sec.length}" role="group"${soru ? ` aria-label="${soru}"` : ''}>${sec.map(([k, m]) => `<button data-${ad}="${k}" aria-pressed="${k === secili}">${m}</button>`).join('')}</div>`;
function okumaYaz(a, o, i) {
  const say = o.kez > 1 ? `<span class="kez" data-n="${o.kez}" aria-label="${doldur(M.kere, { n: o.kez })}">${o.kez === 3 ? '<i></i><i></i><i></i>' : `<b>${doldur(M.kere, { n: o.kez })}</b>`}</span>` : '';
  return `<div class="okuma" data-o="${i}">` + o.satirlar.map((s, k) => k < (o.bastan || 0) ? '' : `<button class="satir" data-s="${a.no}:${i}:${k}"><span class="ar" lang="ar" dir="rtl">${s.ar || ''}</span>${s.ok ? `<span class="ok" dir="auto">${s.ok}</span>` : ''}${s.an ? `<span class="an">${s.an}</span>` : ''}</button>`).join('') + (o.kez === 33 ? '' : say) + anlam(o.bastan ? '' : o.anlam) + '</div>';
}
const N33 = 33, tane = Array.from({ length: N33 }, (_, i) => { const u = (i + .5) / N33 * 6.28319 - 1.5708; return `<circle cx="${(60 + 50 * Math.cos(u)).toFixed(1)}" cy="${(60 + 50 * Math.sin(u)).toFixed(1)}" r="4.1"/>`; }).join('');
/** Namaz nasıl kılınıyor: tek başına, imamla ya da imama sonradan yetişerek. Niyet adımında ve rekât düğmesinin penceresinde aynıdır. */
const kilinisVar = () => H.b.imam && H.namaz !== 'cenaze', kilinisi = () => uyanMi(H.b, S) ? (S.yetisme && yetismeler(H.namaz, H.b).length ? 2 : 1) : 0;
function kilinis(k = kilinisi()) {
  if (!kilinisVar()) return ''; const y = H.tur < 2 ? yetismeler(H.namaz, H.b) : [];
  const kart = (i, ad) => `<button class="kart" data-imam="${i}" aria-pressed="${i === k}"><span class="res3" style="background-image:url(${KART[H.cins][i]})">${i ? `<em aria-hidden="true">${M.kisi.siz}</em>` : ''}</span><span>${ad}</span></button>`;
  return `<div class="kartlar" role="group" aria-label="${M.secim.nasil}">${[...(H.b.imam === 'olur' ? [kart(0, M.secim.yalniz)] : []), kart(1, M.secim.uyan), ...(y.length ? [kart(2, M.secim.gec)] : [])].join('')}</div>` + (k === 2 ? yetisSec(y) : k ? `<p class="ipnot">${cizgi(NIK.cemaat)}${M.secim.uyanNot}</p>` : '');
}
/** İmamın rekâtları: yetiştiğiniz kareye basılır; kaçanlar sönük, imamla kılınanlar dolu, sonra tek başınıza kılacaklarınız çerçeveli. */
function yetisSec(y) {
  const R = H.b.rekat, n = S.yetisme, son = n > R, tane = (ik, ad, r) => `<li class="${ik}">${cizgi(NIK[ik ? 'cemaat' : 'kisi'])}<span>${ad}<b>${doldur(M.rekatSayi, { n: r })}</b></span></li>`;
  const kutu = (nit, sinif, x, m) => `<button ${nit} class="${sinif}" aria-label="${doldur(M.rekat, { n: x })}"><i style="${poz('ruku', 'erkek')}"></i><span><b>${rakam(x)}</b><small>${m}</small></span></button>`;
  return `<p class="soru">${M.secim.kacinci}</p><div class="yol" role="group">${kutu('data-imam="1"', 'gecti', 1, M.secim.kacti)}${y.filter(x => x <= R).map(x => kutu(`data-yetis="${x}" aria-pressed="${x === n}"`, x < n ? 'gecti' : 'imamla', x, x < n ? M.secim.kacti : M.secim.uyan)).join('')}<button data-yetis="${R + 1}" aria-pressed="${son}" class="imamla otur"><i style="${poz('kade', 'erkek')}"></i><small>${M.secim.sonRuku}</small></button></div>`
    + `<ul class="sonuc">${son ? '' : tane('dolu', M.secim.uyan, R - n + 1)}${tane('', M.secim.yalniz, Math.min(n - 1, R))}</ul><p class="ipnot">${cizgi(NIK.yanilma)}${M.secim.rukuNot}</p>`;
}
const duzey = d => d ? `<button class="duzey" data-duzey="${d}">${cizgi(NIK[d])}${M.ses[d]}</button>` : '';
function adimYaz(a, g) {
  const ilk = a === g.a[0], ad = adimAdi(a), degis = a.yap === 'sure' ? `<button class="kucuk" id="degistir">${M.dugme.degistir}</button>` : '', yap = ilk && H.odak !== 'butun' ? yakinMetni(bitis(a), H.odak, H.cins) : yapMetni(a, H.cins);
  let y = ad === g.ad ? '' : `<h2>${ad}${degis}</h2>`;
  if (a.yap === 'sehivBas' || a.yap === 'tilavetBas') y += `<p class="neden">${M.secim[a.yap === 'sehivBas' ? 'sehivNeden' : 'tilavetNeden']}</p>`;
  if (yap) y += `<p class="yap">${yap}</p>`;
  if (a.durus === 'niyet') y = (kilinisVar() ? `<h2>${M.secim.nasil}</h2>` + kilinis() : '') + y + `<p class="niyet">“${niyet(H.namaz, H.b, uyanMi(H.b, S))}”</p><p class="an">${M.niyet.kalben}</p>`;
  if (!a.no && !H.sira && H.tur < 2 && M.not[H.namaz]) y = `<p class="ipnot">${namazIkon(H.namaz)}${M.not[H.namaz]}</p>` + y;
  if (a.yap === 'tilavetBas') y += `<p class="soru">${M.secim.secdeAyetleri}</p><p class="cip">${SECDE_AYETLERI.map(([, n, tr, ar]) => `<span>${adOku(tr, ar)}<b>${rakam(n)}</b></span>`).join('')}</p>`;
  if (a.yap === 'tesbihatBas') y += ikili('tesbihat', Object.entries(M.tesbihatTur), S.tesbihat) + `<p class="an not">${M.tesbihatNot[S.tesbihat]}</p>` + (H.namaz === 'tesbihat' && S.tesbihat === 'buyuk' ? ikili('vakit', VAKITLER.map(v => [v, namazAdi(v)]), S.vakit) : '');
  if (a.ad === 'cenazeDua') y += ikili('kim', [['erkek', M.dugme.erkek], ['kadin', M.dugme.kadin], ['oglan', M.secim.oglan], ['kiz', M.secim.kiz]], S.cenaze, M.secim.kimin);
  if (a.yap === 'say') y += `<div class="ikili neyle" role="group">${['tesbih', 'parmak'].map(k => `<button data-sayma="${k}" aria-pressed="${k === S.sayma}">${cizgi(NIK[k])}<span>${M.secim[k]}</span></button>`).join('')}</div><button id="halka" aria-label="${doldur(M.kere, { n: 33 })}"><svg viewBox="0 0 120 120" aria-hidden="true">${tane}</svg><b>${rakam(0)}</b></button>`;
  const once = g.a[g.a.indexOf(a) - 1]; if (a.okumalar.length && a.ses !== once?.ses) y = y.endsWith('</p>') && yap && y.includes('class="yap"') ? y.slice(0, -4) + ' ' + duzey(a.ses) + '</p>' : y + duzey(a.ses);
  return `<section data-a="${a.no}">${y}${a.okumalar.map((o, i) => okumaYaz(a, o, i)).join('')}</section>`;
}
function grupYaz() { const g = H.g[H.a[H.no].g]; yazilan = H.a[H.no].g; $('ad').textContent = g.ad; $('oku').innerHTML = g.a.map(a => adimYaz(a, g)).join(''); $('oku').scrollTop = 0; H.vurgu = null; for (const d of hepsi('#oku :is([data-tesbihat],.kart>span:last-child,.neyle span)')) kucult(d, 10); }
function yaz() {
  if (H.hazir) gonder({ tur: 'yer', yer: { namaz: H.namaz, sira: H.sira, no: H.no, tur: H.tur, imam: S.imam, yetisme: S.yetisme } });
  const a = H.a[H.no], son = H.no === H.a.length - 1, sonraki = siradaki();
  const sor = a.durus === 'niyet' && !!kilinisVar(), sorardi = document.body.classList.contains('sorar'); document.body.classList.toggle('sorar', sor);
  if (sorardi && !sor) hepsi('.kare .ad').forEach(durusAdi); // gizli şerit ölçülemez, görününce ölçülür
  if (a.g !== yazilan) { grupYaz(); isaretle(); if (!sakin && H.hazir) $('oku').animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  $('yanildim').hidden = !H.b.rekat || H.namaz === 'cenaze' || a.durus === 'niyet';
  const k = kilinisVar(), r = rekatYazi(a); $('rek').disabled = !k; $('rek').innerHTML = k ? `${cizgi(NIK[kilinisi() && a.etiket?.kim !== 'kendi' ? 'cemaat' : 'kisi'])}<span>${r || (kilinisi() ? M.secim.uyan : M.secim.yalniz)}</span>${cizgi('<path d="M6 9.5l6 6 6-6"/>')}` : r; k ? $('rek').setAttribute('aria-label', `${M.secim.nasil} ${$('rek').textContent}`) : $('rek').removeAttribute('aria-label'); baslikSigdir(); hepsi('#bolumler [aria-pressed=true] i').forEach((i, n) => i.className = n + 1 < a.rekat || H.bitti ? 'dolu' : n + 1 === a.rekat ? 'simdi' : '');
  document.querySelector('[data-o=ayak] span').textContent = secdeMi(a.durus) ? M.dugme.beden : M.dugme.ayaklar;
  aktifle(); H.elsay = H.tane = 0; vurgula(null); gorunSatir(document.querySelector('#oku .aktif'), true);
  $('onceki').disabled = !H.no && !H.sira && H.tur < 2; $('sonraki').disabled = son && !sonraki; $('sirada').hidden = true; dugme();
}
function gorunSatir(d, bas) {
  if (!d || performance.now() - (H.kaydirdi || -9e9) < 4000) return; const k = $('oku'), q = k.getBoundingClientRect(), s = d.getBoundingClientRect(), r = { top: s.top, bottom: s.bottom, height: s.height };
  if (!bas && !d.nextElementSibling?.matches('.satir')) { r.bottom = Math.min(d.parentNode.getBoundingClientRect().bottom, r.top + q.height - 26); r.height = r.bottom - r.top; } // son satırla birlikte tekrar noktaları ve anlam da görünsün
  const n = !bas && d.closest('section').querySelector('.neyle'); if (n) { r.top = n.getBoundingClientRect().top; r.height = q.height - 24; } // "Tesbihle | Parmakla" yarım kesilmesin: düğme en üstte, okunan hemen altında durur
  if (bas ? H.no !== H.g[yazilan].a[0].no || k.scrollTop : r.top < q.top + 4 || r.bottom > q.bottom - 18) k.scrollTo({ top: bas && H.no === H.g[yazilan].a[0].no ? 0 : k.scrollTop + r.top - q.top - (bas ? 0 : Math.max(4, (q.height - r.height) / 3)), behavior: sakin ? 'auto' : 'smooth' });
}
/** v: okunan satır ({o, k, tur}); kaçıncı tekrar olduğu nokta ya da halkayla dolar */
function vurgula(v) {
  const k = v ? `${H.no}:${v.o}:${v.k}:${v.tur}` : ''; if (k === H.vurgu) return; H.vurgu = k;
  for (const d of hepsi('#oku .okunan')) d.classList.remove('okunan'); if (!v) { for (const i of hepsi('#oku .kez i')) i.className = H.t > H.a[H.no].okuBas + .1 ? 'dolu' : ''; return halka(H.elsay); }
  const d = document.querySelector(`[data-s="${H.no}:${v.o}:${v.k}"]`); if (!d) return; d.classList.add('okunan'); if (v.tur === 0 || v.k) gorunSatir(d);
  const z = d.parentNode.querySelector('.kez'); if (z) { z.querySelectorAll('i').forEach((i, j) => i.className = j <= v.tur ? 'dolu' : ''); const b = z.querySelector('b'); if (b) b.textContent = `${rakam(v.tur + 1)} / ${rakam(z.dataset.n)}`; }
  const kez = H.a[H.no].okumalar[v.o].kez; H.tane = kez >= 3 ? v.tur + 1 : 0; if (H.a[H.no].yap === 'say' && kez === N33) halka(H.elsay = H.tane);
}
const aktifle = () => { for (const d of hepsi('#oku section')) d.classList.toggle('aktif', +d.dataset.a === H.no); };
function halka(n) { const h = document.querySelector('.aktif #halka'); if (!h) return; h.querySelectorAll('circle').forEach((c, i) => c.classList.toggle('dolu', i < n)); h.querySelector('b').textContent = rakam(n); }
function say() { if (H.elsay >= N33) return; H.akis = H.oyna = false; sus(); dugme(); halka(H.tane = ++H.elsay); gonder({ tur: 'titre', son: H.elsay === N33 }); if (H.elsay === N33) { const n = H.no; setTimeout(() => H.no === n && H.elsay === N33 && ileri(1), 700); } }

/* akış */
/** Adıma gider. Akış sürüyorsa sürer, durmuşsa yalnız bu adımın hareketi oynar ve kişi okurken bekler. */
function git(no, t = 0) {
  H.bitti = false; sus(); const ardisik = no === H.no + 1 && H.kare !== null, yeniGrup = H.a[no].g !== H.a[H.no].g; bagla(no, ardisik); H.ani_ = !ardisik; H.no = no; H.t = t; H.oyna = true;
  if (yeniGrup || !ardisik) kamera(true); yaz(); if (H.ses) sirala(t);
}
/** Bu bölüm bitince sıradaki: aynı bölümün sonraki iki rekâtı ya da namazın sonraki bölümü. */
const siradaki = () => { const s = NAMAZLAR[H.namaz][H.sira + 1]; return turVar() ? rekatAdi(H.b.rekat + 1) : s && bolumAdi(H.namaz, s); };
function ileri(y) {
  const n = H.no + y; if (n >= 0 && n < H.a.length) return git(n);
  const tur = H.tur + y, ayni = y > 0 ? turVar() : tur > 0, s = H.sira + (ayni ? 0 : y); if (!NAMAZLAR[H.namaz][s]) return; const akis = H.akis; kur(H.namaz, s, 0, ayni ? tur : 1); H.akis = akis; git(0);
}
function oynat() {
  if (oynuyorMu()) { H.oyna = H.akis = false; sus(); return dugme(); }
  if (H.ses && saklanan.sesli === undefined) { sakla('sesli', saklanan.sesli = true); bildir(M.sesliOkunan, true); } // sesi ilk duyan, kimin okuduğunu bilsin
  const a = H.a[H.no]; H.akis = true; if (H.no === H.a.length - 1 && H.t >= a.son - .05) return git(0);
  if (H.t >= a.hareketSon && H.t < a.okuBas + .1) H.t = Math.max(H.t, a.okuBas); H.oyna = true; sesiTazele(); if (H.ses) sirala(H.t); dugme();
}
const oynuyorMu = () => H.akis || (H.oyna && H.ses);
let bildirilen = false;
function dugme() { const o = oynuyorMu(); if (bildirilen !== o) gonder({ tur: 'oyna', acik: bildirilen = o }); const m = o ? M.dugme.durdur : M.dugme.oynat; $('oynatik').innerHTML = o ? IK.dur : IK.oynat; $('oynatad').textContent = m; document.body.classList.toggle('oynuyor', !!o); $('oynat').setAttribute('aria-label', m); kumanda(); }
function bitti() {
  if (H.no < H.a.length - 1) return git(H.no + 1);
  H.oyna = H.akis = false; const s = siradaki(); H.bitti = true; hepsi('#bolumler [aria-pressed=true] i').forEach(i => i.className = 'dolu'); if (s) { $('siradaad').textContent = doldur(M.sirada, { bolum: s }); $('sirada').hidden = false; } else bildir(ayar.kabul, true); dugme();
}
function zaman(dt) {
  if (!H.oyna) return; const a = H.a[H.no], p = a.p, hiz = H.yavas ? .4 : 1, t = H.ses ? ses.ilerlet(H.t, dt, hiz, performance.now()) : H.t + dt * hiz; H.t = t; if (t <= a.hareketBas) H.bek += dt;
  if (H.akis) { if (t >= a.son) bitti(); }
  else if (H.ses && a.durus === 'dua') { if (t >= a.son) { H.oyna = false; vurgula(null); dugme(); } } // sesli duada okuma bitince eller yüze sürülür; sessizde kişi kendi okurken eller açık kalır
  else if (H.ses ? !ses.kuyruk?.length && t >= Math.max(a.hareketBas + p.sure, a.okumalar.length ? a.okuSon : 0) - .05 : t >= Math.max(a.hareketBas + p.sure, .5)) { H.t = Math.min(t, a.donBas - .001); H.oyna = false; if (H.ses) vurgula(null); dugme(); }
}
/** Hareket başlamadan (anlatım sürerken, sesin açılması beklenirken) figür önceki duruşunda soluklanır. */
function bekleyis(k, p) {
  const [y, b] = k.pl(H.no - 1)?.sonra || p.dur, o = k.durak; if (o < y || o > b || b - y < 2) return o;
  const T = Math.max(4, (b - y) * 2 / 15); return nefes([y, b], T / 6.2832 * Math.acos(kis(1 - 2 * (o - y) / (b - y), -1, 1)) + H.bek);
}
/** Sayılan zikirde el saate değil sayıya bağlıdır. n: söylenen tekrar, x: başparmağın olduğu yer; sayı başa dönünce `once`tan yumuşakça geçilir. */
const Y = { n: 0, x: 0, once: 0, k: 99 };
function saydir(dt) { const n = H.tane || 0; if (n < Y.n) { Y.once = sayKare(Y.x); Y.x = Y.k = 0; } Y.n = n; Y.k += dt * 30; Y.x = Math.min(n, Y.x + dt * Math.max(1, n - Y.x) / .36); }
/** i: soluklanan duruşun karesi; parmağın hareketi üstüne eklenir */
const sayan = (p, i) => karis(p.say + Y.once, [[i, 1], [p.say, -1], [p.say + sayKare(Y.x), 1]], Y.k);
/** Tesbih: baştan çekilen tane sayısı. Zikir değişince imame de geçilir ve yeni tur başlar (`bas`). */
const Z = { n: 0, bas: 0, x: 0 };
function cektir(dt) { const n = H.tane || 0; if (n < Z.n) Z.bas = Math.ceil(Z.x / TUR) * TUR; Z.n = n; Z.x = Math.min(Z.bas + n, Z.x + dt * Math.max(1, (Z.bas + n - Z.x) * 1.5) / .36); if (H.ani_) Z.x = Z.bas + n; }
const ceken = i => { const k = cek(H.P, Z.bas + Z.n - Z.x > 1.5 ? 0 : Z.x)[1]; return [[H.P.cek.a - 1, -1], [k, 1], [i, 1]]; };
function tesbihKare(dt, o) {
  const i = sahne.insan, var_ = H.a.some(a => a.yap === 'say'); if (!i.tes && !var_) return; const t = i.tes ||= new Tesbih(i), tut = var_ && tutar(H.P, o);
  t.kok.visible = var_; if (!var_) t.ilk = true; else { if (!tut) Z.bas = Z.x = 0; t.kare(dt, tut, cek(H.P, Z.x)[0], H.ani_); }
}
/** Kişi bir şey okurken dudakları kıpırdar; susunca, dinlerken ve duraklatınca kapanır. */
let konusur = 0;
function dudak(dt) { konusur += ((H.oyna && H.vurgu ? 1 : 0) - konusur) * (1 - Math.exp(-dt * 14)); Insan.agiz = konusur * .06 * (.45 + .35 * Math.sin(H.t * 17) + .2 * Math.sin(H.t * 27.3)); }
/** k: hareketi izlenen kişi (H: ekrandaki kişi, E: ondan ayrı oynayan imam) */
function ornek(k = H) {
  const p = k.pl(H.no), h = (H.t - p.bas) * p.hiz; let o;
  if (p.sure && h <= 0) o = [[k.once = bekleyis(k, p), 1]];
  else if (h < p.sure) o = yolda(p, h * 30, k.once);
  else if (H.t >= p.donBas) { const q = (H.t - p.donBas) * 30; const [x, y] = p.don; o = karis(k.donOnce ??= k.kare ?? x, x + Math.sign(y - x) * Math.min(q, Math.abs(y - x)), q); }
  else { k.donOnce = null; let i = nefes(p.dur, h - p.sure); i = p.say ? sayan(p, i) : H.a[H.no].durus === 'tane' ? ceken(i) : [[i, 1]]; o = p.sure ? i : karis(k.once, i, h * 30); }
  k.kare = o.at(-1)[0]; return o;
}
const bagla = (no, ardisik) => { for (const k of [H, E, D]) if (k.pl(no)) k.once = k.durak = ardisik && k.kare !== null ? k.kare : k.pl(no).once; H.bek = 0; };

/* cemaat: imam önde, kişi ve yanındakiler safta. Hepsi imamın hareketini kendi gecikmesiyle, geriden izler (`Iz`). */
H.pl = no => H.a[no]?.p; // H: ekrandaki kişi, E: erkek safı (kişiden ayrıysa), D: hutbedeki imam
const E = { pl: no => E.p?.[no], p: null, once: 0, durak: 0, kare: null }, D = { pl: no => D.p?.[no], p: null, once: 0, durak: 0, kare: null }, C = { saf: null, z: 0, gec: 0, az: 0 };
const cemaatMi = () => H.b && H.a.length && (uyanMi(H.b, S) || H.b.id === 'hutbe');
function cemaatKur() {
  const e = yuklu.erkek; if (cemaatMi() && !e) getir('erkek').then(() => H.a.length && planla()).catch(() => bildir(ayar.hata)); // kadın figürüyle açılmışsa imam sonradan gelir
  const d = cemaatMi() && e ? yerlesim(H, S, yuklu) : null, k = d?.ad || ''; E.p = D.p = null;
  if (d?.ayri) { E.p = imamPlani(e.parca, H.a); if (E.kare === null) E.once = E.durak = E.p[H.no]?.once; }
  if (d?.hutbe) { D.p = H.a.map(() => duran(e.parca.niyet)); D.once = D.durak = D.p[0].once; }
  if (k !== C.ad) {
    C.ad = k; C.saf = sahne.cemaat(d); C.ben = d && new Iz(yuklu[H.cins]); C.erkek = d?.ayri ? new Iz(e) : C.ben; C.imam = d?.hutbe ? new Iz(e) : C.erkek; E.kare = null; C.gec = 0;
    if (d) d.es.forEach((o, i) => Object.assign(C.saf.es[i], { iz: { kadin: C.ben, erkek: C.erkek, imam: C.imam }[o.kim], kim: o.kim, gec: 0 })); if (d) seyrelt(); od = '';
  }
}
/** Çok yavaş cihazda kişinin yanındakiler birer birer çekilir; imam ve kişi kalır. */
const seyrelt = () => C.saf.es.filter(e => e.kim !== 'imam').reverse().forEach((e, i) => { if (i < C.az) e.kok.visible = e.yerG.visible = e.halilar[0].visible = e.halilar[1].visible = false; });
/** Figürleri yerleştirir. dt: geçen gerçek süre; ani: herkes aynı anda yerinde (adım atlandı) */
function cemaatKare(dt, ani) {
  const z = C.z += dt, a = H.a[H.no], tek = a.etiket?.kim === 'kendi' || (S.yetisme && H.tur < 2 && a.no < 2), ben = sahne.insan;
  const izler = [[C.ben, H]]; if (E.p) izler.push([C.erkek, E]); if (D.p) izler.push([C.imam, D]); if (ani) for (const [iz] of izler) iz.sifirla();
  // her figürün hareketi saniyede en çok 30 kez hesaplanır, hepsi aynı kareye denk getirilmez; arası okunurken tamamlanır
  let say = 0; for (const [iz, k] of izler.sort((x, y) => x[0].son - y[0].son)) { const o = ornek(k); if (!iz.h.length) { iz.ekle(z - 1.3, o); iz.ekle(z, o); } else if (!say && z - iz.son >= .03) { iz.ekle(z, o); say++; } }
  const yaklas = (x, h) => ani ? h : x + kis(h - x, -dt * .7, dt * .7); // gecikme yavaşça değişir: kimse geri gitmez
  C.gec = yaklas(C.gec, tek ? .034 : gecikme(0, H.no)); C.ben.oku(z - C.gec, ben.cikti); ben.yaz(sahne.yerDoku);
  C.saf.es.forEach((e, i) => { if (!e.kok.visible) return; e.gec = yaklas(e.gec, e.kim === 'imam' ? .034 : gecikme(i + 1, H.no)); e.kare(e.iz, z - e.gec); });
}

/* ses: sıra ve hareketle eşleme `src/core/rehber/sesAkisi.ts`'te; burada ne söyleneceği ve gelen haberin ekrandaki karşılığı */
const ses = new SesAkisi(m => gonder(m.tur === 'sus' ? m : { ...m, kulaklik: G.kulaklik, ...(m.tur === 'soyle' && { yavas: H.yavas }) }), ayar.sesler || []);
/** Bağlantı ya da ses geri gelmiş olabilir: her başlatışta yeniden denenir. */
const sesiTazele = () => { ses.kayitYok = false; ses.anlatimYok = !ayar.ses; };
const anlatimKimligi = a => a.durus + a.yap;
function sirala(t = 0) {
  const a = H.a[H.no], k = anlatimKimligi(a), yap = H.odak === 'butun' ? (a.durus === 'sehadet' ? M.yap.sehadetSes : (a.yap === 'say' ? M.yap.sayBas + ' ' : '') + yapMetni(a, H.cins)) : yakinMetni(bitis(a), H.odak, H.cins), soyle = t <= .1 && yap && !(H.akis && H.soylendi.has(k)); if (soyle) H.soylendi.add(k);
  ses.baslat(a, t, soyle ? `${adimAdi(a)}. ${yap}` : null);
}
// yarım kalan anlatım yeniden söylenir, yarım kalan satır baştan okunur
function sus() { if (ses.duyulan?.soyle) H.soylendi.delete(anlatimKimligi(H.a[H.no])); H.t = ses.sus(H.t); }
/** Uygulama, söz ya da kayıt bitince (ya da çalınamayınca) haber verir. */
function sozBitti(no, sonuc) {
  if (!H.ses) return; const x = ses.bitti(no, sonuc, H.t, performance.now()); H.t = x.t;
  if (x.olay === 'durdu') { H.oyna = H.akis = false; dugme(); } // kulaklık çıktı ya da telefon çaldı: hoparlörden sürmez, "Oynat" kaldığı satırdan sürdürür
  else if (x.olay === 'kulaklik-yok') { sesli(false); bildir(M.secim.kulaklikYok); }
  else if (x.olay === 'ses-yok') bildir(ayar.ses); else if (x.olay === 'anlatim-yok') bildir(ayar.hata); else if (x.olay === 'kayit-yok') bildir(M.sesYok);
}
const sesliYaz = () => { $('sesli').setAttribute('aria-pressed', H.ses); $('sesliad').textContent = H.ses ? M.dugme.sesAcik : M.dugme.sesKapali; };
function sesli(ac) {
  H.ses = ac; sakla('sesli', ac); sesiTazele(); sesliYaz();
  if (!ac) { sus(); H.oyna &&= H.akis; dugme(); } else { bildir(M.sesliOkunan, true); H.akis ? sirala(H.t) : git(H.no); }
}

/* kamera: hedef hareketi yumuşak izler, kullanıcı döndürünce açı onda kalır */
const K = { y: 36, e: 6, u: 4.5, hy: 36, he: 6, hu: 4.5, m: new Vector3(0, -.2, .9), hm: new Vector3(), vy: 0, ve: 0, sol: -5 * RTL }, g1 = new Vector3(), g2 = new Vector3();
const yerinde = () => H.t >= H.a[H.no].hareketBas + H.a[H.no].p.sure - .04 + (C.saf ? C.gec : 0) && H.t < H.a[H.no].donBas + .1;
// hareket sürerken bütün beden, el ve ayak yerine oturunca yakın görünüm
const odak = () => H.odak !== 'butun' && H.oyna && !H.elle && !yerinde() ? 'butun' : H.odak;
let od = '', bd = '';
// imama otururken yetişen önce ayakta tekbir alır: oturana kadar ayaktaki görünüm
const beden = () => { const a = H.a[H.no], [x, y] = a.p.yol[0] || [0, 0]; return a.ad === 'imamlaOturus' && H.oyna && H.t * 30 < Math.abs(y - x) + 32 ? 'kiyam' : a.durus; };
// dar telefonda secdedeki baş soldaki düğmelerin altında kalmasın: figür biraz uzaklaşır ve aşağı iner
const darSecde = () => innerWidth <= 480 && od === 'butun' && secdeMi(H.a[H.no].durus);
function kamera(sifirla) { let [y, e, u] = DURUS[(od = odak()) === 'butun' ? bd = beden() : bitis(H.a[H.no])].kam[od]; if (safta()) [y, e, u] = KAMERA[H.cins][secdeMi(H.a[H.no].durus) ? 'secde' : 'kam']; else if (darSecde()) u *= 1.2; if (sifirla) H.elle = false; if (H.elle) { K.hu = u * (H.kat || 1); return; } H.kat = 1; const d = ((y - K.y + 540) % 360) - 180; K.hy = K.y + d; K.he = e; K.hu = u; K.vy = K.ve = 0; }
const safta = () => C.saf && od === 'butun';
function hedef() {
  if (safta()) { const k = KAMERA[H.cins], [x, y, z] = k.hedef; return K.hm.set(x, y + (secdeMi(H.a[H.no].durus) ? k.yana : 0), z); } // secdede imamın başı soldaki düğmelerin altında kalmasın
  const i = sahne.insan, b = i.h.bas, r = i.h.nok, d = H.a[H.no].durus; i.nokta(b, r.bas, g1);
  if (od === 'bas') return K.hm.copy(g1);
  i.nokta(r.elb[0], r.el[0], g2); const e2 = i.nokta(r.elb[1], r.el[1], new Vector3());
  if (od === 'el' && d === 'tane') { i.nokta(...i.h.yon.R.avuc.slice(0, 2), K.hm); K.hm.z -= .05; return K.hm; } // elin altında sarkan tesbihle birlikte
  if (od === 'el') return d === 'tesbih' ? i.nokta(...i.h.yon.R.avuc.slice(0, 2), K.hm) : d === 'sehadet' ? K.hm.copy(e2) : K.hm.addVectors(g2, e2).multiplyScalar(.5);
  if (od === 'ayak') return secdeMi(d) ? K.hm.set(0, (g1.y - .1) / 2, .28) : K.hm.set(0, i.nokta(r.ayb, r.ay, g2).y - .05, d === 'ruku' || d === 'kalkis' ? .38 : .12);
  if (d === 'tesbih' || d === 'tane') return K.hm.set(e2.x * .4, (g1.y + e2.y) * .5, g1.z * .68); // sayan parmak görünsün: baş ile el arası
  K.hm.set(0, g1.y * .5 - .02, Math.max(g1.z * .5, .36) + .04); if (I.acik && I.goz && isler.bakis) K.hm.y = Math.min(K.hm.y, isler.bakis.y * .4); if (darSecde()) K.hm.z += .2; return K.hm; // baktığı yer de kadraja girsin
}
function boyut() { // alttaki düğmeler için sahne biraz yukarı kayar
  sigdir();
  const r = $('sahne').getBoundingClientRect(); if (!r.width) return; sahne.c.setPixelRatio(H.oran ||= Math.min(devicePixelRatio, 2)); sahne.c.setSize(r.width, r.height, false); sahne.kam.aspect = r.width / r.height; dar.matches ? sahne.kam.setViewOffset(r.width, r.height, RTL * -5, Math.min(26, r.height * .05), r.width, r.height) : sahne.kam.setViewOffset(r.width, r.height, 0, 44, r.width, r.height);
  if (H.hazir) sahne.c.render(sahne.s, sahne.kam); // boyut değişince tuval silinir; aynı karede çizilmezse sahne bir an kararır
}
let son = 0, sure = 0, sayac = 0, sira = 0, ara = 0, nefesli = 0;
const dur = () => { cancelAnimationFrame(sira); clearTimeout(ara); sira = 0; };
const devam = () => { if (!sira && H.hazir && !H.gizli && !H.bekle) { son = performance.now(); sure = sayac = 0; sira = requestAnimationFrame(dongu); } };
// ekran görünmüyorken hiç çizilmez, ses susar
function gorunur(g) { H.gizli = !g; if (g) return devam(); dur(); if (H.hazir) { sus(); H.oyna = H.akis = false; dugme(); } }
function dongu(z) {
  const fark = Math.max(0, z - son) / 1000, dt = Math.min(.1, fark || .016); son = z;
  // çok yavaş ekran kartında kareler arka arkaya dizilirse dokunuşa sıra gelmez: beklerken (oynatma yokken) araya boşluk konur
  nefesli = !H.oyna && fark - nefesli > .15 ? .2 : 0; if (nefesli) ara = setTimeout(() => { sira = requestAnimationFrame(dongu); }, 200); else sira = requestAnimationFrame(dongu);
  if (!H.oyna && !H.akis && document.querySelector('dialog[open]:not(#gorunum)')) return; // pencerenin arkasında duran sahne çizilmez (ayarlar dışında: işaretler anında görünür)
  kare(dt, z / 1000);
  // yavaş cihazda çözünürlük, geciktiği kadar düşer (ilk kareler derleme payı taşıdığı için sayılmaz)
  if (++sayac > 3) sure += Math.min(.25, fark); if (sayac >= 45 || sure > 1.5) { const ort = sure / (sayac - 3); if (ort > .034 && H.oran > 1) { H.oran = Math.max(1, H.oran * kis(Math.sqrt(.033 / ort), .5, .8)); boyut(); } else if (ort > .045 && C.saf) { C.az = Math.min(3, C.az + 1); seyrelt(); } sure = sayac = 0; }
}
function kare(dt, z) {
  zaman(dt); saydir(dt); cektir(dt); dudak(dt); const a = H.a[H.no], t = H.t;
  if (H.akis || (H.oyna && H.ses)) { const q = H.ses && ses.duyulan; vurgula(q?.ses ? q : [...a.gecis, ...a.satirlar].find(s => t > s.bas && t < s.son) || null); }
  $('oku').classList.toggle('anlatiyor', !!(H.oyna && H.ses && ses.duyulan?.soyle));
  if (C.saf) { cemaatKare(dt, H.ani_ || H.ani); if (sahne.insan.tes) sahne.insan.tes.kok.visible = false; } else { const o = ornek(); sahne.insan.kare(o, sahne.yerDoku); tesbihKare(dt, o); } H.ani_ = false; if ((odak() !== od || od === 'butun' && beden() !== bd) && !H.elle) kamera(); hedef();
  const f = H.ani ? 1 : 1 - Math.exp(-dt * (sakin ? 60 : 4.2)), f2 = H.ani ? 1 : 1 - Math.exp(-dt * 6); K.m.lerp(K.hm, f2);
  if (H.elle) { if (!P.size) { K.y += K.vy * dt; K.e += K.ve * dt; K.vy *= Math.exp(-dt * 5); K.ve *= Math.exp(-dt * 5); } K.u += (K.hu - K.u) * f2; } else { K.y += (K.hy - K.y) * f; K.e += (K.he - K.e) * f; K.u += (K.hu - K.u) * f; }
  K.e = kis(K.e, -3, 80); const en = sahne.kam.aspect, u = K.u * (od === 'butun' ? (dar.matches ? kis(1 / en, 1.12, 1.5) * (1 + Math.max(0, 300 - innerWidth / en) / 420) : 1.1) : (dar.matches ? 1.25 : 1)), y = K.y * Math.PI / 180, e = K.e * Math.PI / 180;
  const c = sahne.kam; c.position.set(K.m.x + Math.sin(y) * Math.cos(e) * u, K.m.y - Math.cos(y) * Math.cos(e) * u, Math.max(.04, K.m.z + Math.sin(e) * u)); c.lookAt(K.m); if (dar.matches && c.view) { K.sol += ((darSecde() ? -28 + RTL * 6 : (od === 'butun' ? -5 : 30) * RTL) - K.sol) * f; c.view.offsetX = K.sol; } c.updateProjectionMatrix(); sahne.ciz(null, z);
  isler.kisiler = safta() ? [[M.kisi.siz, sahne.insan], [M.kisi.imam, C.saf.es[0]]] : null; isler.ciz(sahne.insan, c, I.acik ? I : {}, { ...isaret(bitis(a), H.cins), ...(t >= a.donBas && { el: null, goz: null }) }, od === 'butun' && yerinde(), H.ani || sakin ? 9 : dt, dar.matches ? [...H.bos, $('ipucu').classList.contains('git') ? 14 : 112] : [12, 12, 126], H.tane);
  // çubuk hareketi sarar; hareketsiz okuyuşta okumanın ne kadarının geçtiğini gösterir
  const o = kis(a.p.sure > .1 ? (t - a.hareketBas) / a.p.sure : t / a.son, 0, 1); $('halkacik').style.strokeDashoffset = 100 - o * 100;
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
function yakin(k) { H.elle = true; const t = DURUS[H.a[H.no].durus].kam[od][2]; K.hu = kis(K.hu * k, .45, 6.5); H.kat = K.hu / t; }
T.addEventListener('wheel', e => { e.preventDefault(); yakin(Math.exp(kis(e.deltaY, -60, 60) * .003)); ipucu(); }, { passive: false });
T.addEventListener('dblclick', () => kamera(true));
setTimeout(() => $('ipucu').classList.add('git'), 7000);
const ipucu = () => { if ($('ipucu').classList.contains('gordu')) return; $('ipucu').classList.add('git', 'gordu'); sakla('ipucu', true); };
if (saklanan.ipucu) $('ipucu').classList.add('git', 'gordu');
for (const o of ['pointerdown', 'wheel', 'touchmove']) $('oku').addEventListener(o, e => { if (o !== 'pointerdown') H.kaydirdi = performance.now(); }, { passive: true }); // kişi kendi okurken metin altından kaymaz
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || !H.hazir || e.ctrlKey || e.metaKey || e.altKey) return; const g = e.target.closest?.('input,button'), k = e.key;
  if (k === ' ' && !g) { e.preventDefault(); oynat(); } else if (e.target === T && k.startsWith('Arrow')) { e.preventDefault(); H.elle = true; if (k === 'ArrowLeft') K.y -= 10; if (k === 'ArrowRight') K.y += 10; if (k === 'ArrowUp') K.e += 6; if (k === 'ArrowDown') K.e -= 6; }
  else if (e.target === T && (k === '+' || k === '-')) yakin(k === '+' ? .88 : 1.14);
});

$('oku').addEventListener('scroll', e => e.target.style.setProperty('--ust', Math.min(e.target.querySelector('.neyle') ? 8 : 16, e.target.scrollTop) + 'px'), { passive: true }); // üstte yarım kalan satır yumuşak biter

/* pencereler */
function ac(id) { $(id).tabIndex = -1; $(id).showModal(); $(id).focus(); $(id).scrollTop = 0; gonder({ tur: 'bilgi', acik: true }); }
const kapat = () => [...hepsi('dialog[open]')].at(-1)?.close();
const konular = { kilinis: [M.secim.sonradan, M.secim.rukuNot, 'cemaat'], yanilma: [M.yanilma.baslik, M.yanilma.tek, 'yanilma'] };
const konuSatiri = k => { const [ad, n, ik] = konular[k]; return `<button class="nm" data-konu="${k}">${cizgi(NIK[ik])}<span><b>${ad}</b><small>${n}</small></span></button>`; };
function konu(k, namazda) {
  if (k === 'yanilma') {
    // cemaatle kılanın kendi hâli en üstte ve açık gelir
    const uyma = kilinisi(), once = !uyma ? '' : uyma === 2 && H.a[H.no].etiket?.kim !== 'imam' ? 'sonradan' : 'imam', sorular = Object.keys(M.yanilma.soru);
    const y1 = SIMDIKI(H.a[H.no], uyma, H.b), ilk = [...new Set([...(once ? [once] : []), ...y1])].slice(0, 4), kart = d => { const y = ['sunnet', 'imam', 'suphe'].includes(d), r = YANILMA[d]; return `<details name="y"${d === once ? ' open' : ''}><summary><i class="${Array.isArray(r) ? 'k3' : r ? '' : 'say'}" style="${Array.isArray(r) ? `background-image:url(${KART[H.cins][r[0]]})` : r ? poz(r) : ''}">${r ? '' : `${rakam(2)}<b>?</b>${rakam(3)}`}</i><span>${M.yanilma.soru[d]}</span></summary>${SARTLI.includes(d) ? '' : `<p class="hukum ${y ? 'yok' : ''}">${cizgi(y ? '<path d="M5 12.5l4.500 4.500L19 7.500"/>' : NIK.sehiv)}${y ? M.yanilma.gerekmez : M.namaz.sehiv}</p>`}<p>${M.yanilma.cevap[d]}</p></details>`; };
    $('yanilmalar').innerHTML = `<h3>${M.yanilma.olasi}</h3>${ilk.map(kart).join('')}<h3>${M.yanilma.digerleri}</h3>${sorular.filter(d => !ilk.includes(d) && !(namazda && (d === 'kunut' && H.b.id !== 'vitir' && H.namaz !== 'vitir' || d === 'ilkOturus' && H.b.rekat < 3))).map(kart).join('')}`; ac('yanilma');
  } else if (k === 'kilinis') {
    if (!yetismeler(H.namaz, H.b).length) { const n = NAMAZLAR[H.namaz].findIndex(b => yetismeler(H.namaz, b).length); n < 0 ? kur('ogle', 1) : kur(H.namaz, n); }
    kilinisYaz(2); ac('kilinis'); kilinisSigdir(); // seçim yapmadan sorar: konuyu yalnız okuyanın namazı değişmez
  }
}
const kilinisSigdir = () => { for (const d of hepsi('#kilinis .kart>span:last-child')) kucult(d, 11); };
const kilinisYaz = k => { $('kilinisic').innerHTML = kilinis(k); kilinisSigdir(); };
/** tur: 0 tek başına, 1 imamla, 2 imama sonradan; yer: yetiştiği rekât */
function yetis(tur, yer) {
  const a = H.a[H.no]; S.yetisme = tur === 2 ? yer || yetismeler(H.namaz, H.b)[0] : 0; if (H.b.imam === 'olur') S.imam = tur > 0;
  const yeni = S.yetisme ? 0 : adimlar(H.namaz, H.sira, H.tur).findIndex(x => x.rekat === a.rekat && x.durus === a.durus); yenidenKur(Math.max(0, yeni));
  const k = $('oku'), o = tur === 2 && k.querySelector('[data-yetis]'); if (o) k.scrollTop += o.parentNode.previousElementSibling.getBoundingClientRect().top - k.getBoundingClientRect().top - 18; // yeni soru görünür yerde açılsın
}

/* arama: ad, açıklama ve içinde okunanlar; büyük küçük harf ve işaret ayırmaz */
const sade = m => m.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652\u0670‘’']/g, '').toLowerCase().normalize('NFD').replace(/\u0307/g, '').replace(/ı/g, 'i');
let dizin; const dizinKur = () => dizin ||= [
  ...Object.keys(NAMAZLAR).map(id => [sade(namazAdi(id)), sade([M.not[id] || ayar.aciklama?.[id] || '', id === 'tesbihat' ? tesbihatArananlar(namazAdi(id), M.tesbihatTur) : '', ...new Set(NAMAZLAR[id].flatMap((b, i) => [bolumAdi(id, b), ...adimlar(id, i, 1).flatMap(a => a.oku.map(o => okumaAdi(o.id) || ''))]))].join(' ')), () => satir(id)]),
  ...Object.keys(konular).map(k => [sade(konular[k][0]), sade([konular[k][1], ...(k === 'yanilma' ? Object.values(M.yanilma.soru) : [M.secim.nasil, M.secim.uyan, M.secim.uyanNot, M.secim.kacinci, SONRADAN_ARANANLAR])].join(' ')), () => konuSatiri(k)]),
];
function suz() {
  const q = sade($('ara').value).split(/\s+/).filter(Boolean); if (!q.length) return namazlariYaz();
  const bul = dizinKur().filter(([ad, metin]) => q.every(k => ad.includes(k) || metin.includes(k))), once = q.join(' ');
  $('namazliste').innerHTML = bul.sort((a, b) => b[0].includes(once) - a[0].includes(once)).map(x => x[2]()).join('') || `<p role="status">${M.secim.bulunamadi}</p>`;
}
const satir = id => { const n = M.not[id] || ayar.aciklama?.[id]; return `<button class="nm" data-n="${id}"${id === H.namaz ? ' aria-current="true"' : ''}>${namazIkon(id)}<span><b>${namazAdi(id)}</b>${NAMAZLAR[id].some(b => b.rekat) ? ozet(id) : ''}${n ? `<small>${n}</small>` : ''}</span></button>`; };
function namazlariYaz() {
  const s = ayar.simdi && { ...ayar.simdi, id: ayar.simdi.id === 'cuma' && H.cins === 'kadin' ? 'ogle' : ayar.simdi.id }, k = id => karo(`data-n="${id}"${id === H.namaz ? ' aria-current="true"' : ''}`, namazIkon(id), namazAdi(id)), g = (m, l) => `<h3>${m}</h3><div class="karolar">${l}</div>`;
  $('namazliste').innerHTML = gok(VAKITLER, s, H.namaz, namazAdi, namazIkon, M.secim.simdi)
    + g(M.secim.konular, karo('data-konu="yanilma"', `<i style="${poz('sehadet')}"></i>`, M.yanilma.baslik, 'resimli') + karo('data-konu="kilinis"', `<i class="k3" style="background-image:url(${KART[H.cins][2]})"></i>`, M.secim.gec, 'resimli') + karo('data-n="sehiv"', `<i style="${poz('secde')}"></i>`, namazAdi('sehiv'), 'resimli') + karo('data-n="tilavet"', namazIkon('tilavet'), namazAdi('tilavet')) + karo('data-n="tesbihat"', namazIkon('tesbihat'), namazAdi('tesbihat')) + karo('data-n="tesrik"', namazIkon('tesrik'), namazAdi('tesrik')))
    + g(M.secim.diger, ['vitir', 'cuma', 'teravih', 'bayram', 'cenaze'].map(k).join('')) + g(M.secim.nafile, NAFILELER.map(k).join(''));
}
function sureleriYaz() { const id = H.a.find(a => a.no === H.sureAdim).ad; $('sureliste').innerHTML = KISA_SURELER.map(s => `<button class="nm sr" data-sure="${s}" aria-pressed="${s === id}"><span><b>${okumaAdi(s)}</b><small class="ar" lang="ar" dir="rtl">${okuma(s).satirlar[0].ar}</small></span></button>`).join(''); }
const gorunumYaz = ilk => { for (const k in G) document.body.classList.toggle('yok-' + k, !G[k]); for (const d of hepsi('[data-v]')) d.setAttribute('aria-pressed', d.dataset.v === 'yavas' ? H.yavas : G[d.dataset.v]); $('hizad').textContent = H.yavas ? M.dugme.yavas : M.dugme.normal; if (!ilk) sakla('gorunum', G); };
const boyYaz = b => { document.documentElement.dataset.yazi = b; for (const x of hepsi('[data-boy]')) { x.setAttribute('aria-pressed', x.dataset.boy === b); x.setAttribute('aria-label', `${M.secim.yaziBoyu} ${rakam(x.dataset.boy)}`); } };
function isaretYaz(ilk) { $('isaretac').setAttribute('aria-pressed', I.acik); $('turler').inert = !I.acik; for (const d of hepsi('[data-y]')) d.setAttribute('aria-pressed', I[d.dataset.y]); if (!ilk) sakla('isaretler', I); }
/** Seçim değişince bölüm yeniden kurulur, kişi kaldığı adımda (ya da ona en yakın olanda) kalır. */
const yenidenKur = no => { const k = $('oku').scrollTop; kur(H.namaz, H.sira, Math.min(no, adimlar(H.namaz, H.sira, H.tur).length - 1), H.tur); $('oku').scrollTop = k; };
for (const d of hepsi('dialog')) { d.addEventListener('close', () => gonder({ tur: 'bilgi', acik: !!document.querySelector('dialog[open]') })); d.addEventListener('click', e => { if (e.target === d) d.close(); }); }

document.addEventListener('click', e => {
  const a = e.target.closest('a'); if (a) { e.preventDefault(); return gonder({ tur: 'kaynak' }); } // adresi uygulama bilir ve tarayıcıda açar
  const d = e.target.closest('button'); if (!d) return; const v = d.dataset; if (d.id === 'yeniden') return baslat(); if (d.classList.contains('kapat')) return kapat(); if (!H.hazir) return;
  if (d.id === 'ac') ac('gorunum'); else if (d.id === 'namazsec') { $('ara').value = ''; namazlariYaz(); ac('secim'); }
  else if (v.n) { kapat(); kur(v.n, 0); } else if (v.b) kur(H.namaz, +v.b);
  else if (d.id === 'degistir') { H.sureAdim = +d.closest('section').dataset.a; sureleriYaz(); ac('sureler'); }
  else if (v.sure) { const b = H.a[H.sureAdim]; S.sureler[`${H.namaz}-${H.sira}-${b.etiket?.n ?? b.rekat}`] = v.sure; sakla('sureler', S.sureler); kapat(); yenidenKur(H.sureAdim); if (H.ses) git(H.no); }
  else if (v.imam || v.yetis) { const p = $('kilinis').open; yetis(v.yetis ? 2 : +v.imam, +v.yetis); if (p) v.imam === '2' ? kilinisYaz() : kapat(); }
  else if (d.id === 'rek') { kilinisYaz(); ac('kilinis'); kilinisSigdir(); } else if (v.konu) { if ($('secim').open) kapat(); konu(v.konu, d.id === 'yanildim'); } else if (v.duzey) bildir(v.duzey === 'dinle' ? M.yap.dinle : M.ses[v.duzey + 'Not'], true);
  else if (v.tesbihat) { S.tesbihat = v.tesbihat; sakla('tesbihat', S.tesbihat); yenidenKur(H.no); } else if (v.vakit) { S.vakit = v.vakit; yenidenKur(H.no); }
  else if (v.sayma) { if (v.sayma === S.sayma) return; const akis = H.akis; sakla('sayma', S.sayma = v.sayma); yenidenKur(H.no); git(H.no); H.akis = akis; dugme(); }
  else if (v.kim) { S.cenaze = v.kim; yenidenKur(H.no); }
  else if (v.s) { const [no, o, k] = v.s.split(':').map(Number), x = H.a[no], s = x.satirlar.find(q => q.o === o && q.k === k); if (no !== H.no) git(no, s?.bas || 0); else if (s) { sus(); H.t = s.bas; H.oyna = H.akis || !!H.ses; if (H.ses) sirala(s.bas); dugme(); } }
  else if (d.id === 'halka') say(); else if (v.c) cins(v.c); else if (d.id === 'sirada') { ileri(1); H.akis = true; H.oyna = true; dugme(); } else if (v.boy) { boyYaz(v.boy); sakla('boy', v.boy); } else if (v.g) git(H.g[v.g].a[0].no);
  else if (v.o) { H.odak = v.o === H.odak ? 'butun' : v.o; if (!H.oyna && H.odak !== 'butun') { const { p, hareketBas, donBas } = H.a[H.no]; H.t = Math.max(H.t, Math.min(hareketBas + p.sure + (C.saf ? C.gec : 0), donBas - .001)); } /* duraklatılmışken yakın bakış duruşun bitmiş hâlini gösterir */ $('butun').hidden = H.odak === 'butun'; for (const x of hepsi('.odak button')) x.setAttribute('aria-pressed', x.dataset.o === H.odak); kamera(true); const n = H.elsay; grupYaz(); yaz(); if (n) halka(H.elsay = H.tane = n); else if (H.ses && H.oyna) { sus(); sirala(); } } // zikir sayılırken yakın bakış sesi kesmez, sayıyı başa almaz
  else if (d.id === 'oynat') oynat(); else if (d.id === 'onceki') ileri(-1); else if (d.id === 'sonraki') ileri(1);
  else if (d.id === 'buyut') { const b = document.body.classList.toggle('buyuk'); d.setAttribute('aria-label', b ? M.dugme.kucult : M.dugme.buyut); d.setAttribute('aria-expanded', b); }
  else if (d.id === 'isaretac') { I.acik = !I.acik; if (I.acik && !(I.goz || I.el || I.ayak || I.gov)) I.goz = true; isaretYaz(); } else if (v.y) { I[v.y] = !I[v.y]; if (!(I.goz || I.el || I.ayak || I.gov)) I.acik = false; isaretYaz(); }
  else if (v.v) { if (v.v === 'yavas') H.yavas = !H.yavas; else { G[v.v] = !G[v.v]; if (!(G.ar || G.ok || G.an)) G[v.v] = true; } gorunumYaz(); }
  else if (d.id === 'sesli') sesli(!H.ses);
});
$('ara').addEventListener('input', suz);
// Android'de parmağını düğmede yarım saniye tutanın dokunuşu uzun basış sayılır, tarayıcı click göndermez: bırakınca düğme yine çalışır
let uzun = null; addEventListener('pointerdown', () => { uzun = null; }, true); addEventListener('pointercancel', () => { uzun = null; }, true);
addEventListener('contextmenu', e => { if (e.pointerType !== 'touch') return; e.preventDefault(); uzun = e.target.closest?.('button'); });
addEventListener('pointerup', e => { const b = uzun; uzun = null; if (b?.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click(); }, true);
new ResizeObserver(() => H.hazir && boyut()).observe($('sahne'));
{ const o = okuma('ruku').satirlar[0], [ar, ok] = hepsi('.satirsec [data-v]>:first-child'); ar.textContent = o.ar; ok.textContent = o.ok; ok.parentNode.hidden = !o.ok; }
isaretYaz(true); gorunumYaz(true); boyYaz(saklanan.boy || '1'); sesiTazele(); sesliYaz(); if (!ayar.ses) $('sesbilgi').hidden = true; // telefonlarda bu dilin sesi yok
window.rehber = { gorunur, sozBitti, sozBasladi: no => ses.basladi(no), tema, kapat, ses, H, K, S, git, kur, kare, kamera, ileri, oynat, sahne: () => sahne, C, E }; // uygulama ilk beşini çağırır, kalanı denemeler için
gonder({ tur: 'acildi' }); baslat();
