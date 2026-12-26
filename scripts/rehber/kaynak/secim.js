// Resimli seçimler: namaz seçicisi ve "Yanıldınız mı?" listesi.
/** Her yanılmanın resmi: duruş adı ya da [kılınış kartı]. */
export const YANILMA = { rekat: '', ilkOturus: 'kade', fazla: 'kalkis', okuma: 'kiyam', ruku: 'ruku', secde: 'secde', kunut: 'tekbir', eksik: 'selamSag', unuttum: 'selamSol', sunnet: 'ruku', imam: [1], sonradan: [2], suphe: 'dua' };
/** Hükmü duruma bağlı olanlar: tek satırlık hüküm yanıltır ("Sehiv secdesi" yazar, altı "gerekmez" der), yalnız cevap yazılır. */
export const SARTLI = ['rekat', 'ilkOturus', 'fazla', 'ruku', 'sonradan'];
/** Bulunulan duruşta kişinin yanılmış olabileceği şeyler. */
export const SIMDIKI = (a, uyma, b) => uyma === 1 ? [] : ({
  kiyam: a.rekat === 3 ? ['ilkOturus', 'rekat', 'secde'] : ['rekat', 'secde', 'sunnet'], kalkis: [...(a.rekat > 1 && b.rekat > 2 ? ['ilkOturus'] : []), 'secde', 'rekat'], tekbir: ['sunnet', 'rekat'],
  ruku: ['okuma', ...(b.id === 'vitir' ? ['kunut'] : []), 'sunnet', 'rekat'], kavme: ['okuma', 'sunnet', 'rekat'], secde: ['ruku', 'okuma', 'sunnet'], celse: ['ruku', 'okuma'], secde2: ['ruku', 'okuma', 'sunnet'],
  kade: OTUR(a, b), sehadet: OTUR(a, b), selamSag: ['eksik', 'unuttum', 'rekat'], selamSol: ['eksik', 'unuttum', 'suphe'] }[a.durus] || ['rekat', 'okuma', 'secde']);
const OTUR = (a, b) => a.rekat < b.rekat ? ['ilkOturus', 'rekat', 'secde'] : ['fazla', 'rekat', 'secde'];
export const karo = (nitelik, ikon, ad, ek = '') => `<button class="karo ${ek}" ${nitelik}><span class="tepsi">${ikon}</span><b>${ad}</b></button>`;
/** Beş vakit, güneşin gökteki yolu üstünde. */
const YER = { sabah: [10, 62], ogle: [32, 19], ikindi: [54, 36], aksam: [74, 62], yatsi: [91, 24] };
export const gok = (vakitler, s, acik, ad, ikon, simdi) => `<div class="gok"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 92C6 76 14 19 32 19S62 40 82 88" vector-effect="non-scaling-stroke"/></svg><span class="yer"></span>${vakitler.map(v => `<button data-n="${v}" style="inset-inline-start:${YER[v][0]}%;top:${YER[v][1]}%" class="${v === s?.id ? 'simdi' : ''}"${v === acik ? ' aria-current="true"' : ''}><span class="disk">${ikon(v)}</span><b>${ad(v)}${(x => x ? `<small>${x}</small>` : '')(s?.saatler?.[v] || v === s?.id && s.saat)}</b></button>`).join('')}</div>${s && !vakitler.includes(s.id) ? `<button class="bugun" data-n="${s.id}">${ikon(s.id)}<span><small>${simdi}${s.saat ? `, ${s.saat}` : ''}</small><b>${ad(s.id)}</b></span></button>` : ''}`;
