/**
 * Harekeli Arapçadan okunuş: Türkçe dışındaki Latin ve Kiril yazılı diller için kural tabanlı harf çevirisi.
 * Satır sonunda durulur (son kısa hareke düşer, "-an" tenvini uzar). Hem Tanzil Osmanî imlasını hem düz imlayı okur.
 */
const HARF: Record<string, string> = {
  ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'ḥ', خ: 'kh', د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 'ṣ', ض: 'ḍ', ط: 'ṭ', ظ: 'ẓ',
  ع: 'ʿ', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y', ء: 'ʾ', أ: 'ʾ', إ: 'ʾ', ؤ: 'ʾ', ئ: 'ʾ', ة: 't',
};
const HAREKE: Record<string, string> = { '\u064e': 'a', '\u064f': 'u', '\u0650': 'i', '\u064b': 'an', '\u064c': 'un', '\u064d': 'in' };
const UZUN: Record<string, string> = { a: 'ā', i: 'ī', u: 'ū' };
const KISA: Record<string, string> = { ā: 'a', ī: 'i', ū: 'u' };
const GUNES = 'تثدذرزسشصضطظلن';
const SEDDE = '\u0651', CEZM = '\u0652', HANCER = '\u0670';
const ISARET = '[\\u064b-\\u0655\\u0670]*';

type Harf = { h: string; i: string };
const hareke = (i = '') => [...i].map((c) => HAREKE[c]).find(Boolean) ?? '';
const uzat = (o: string, unlu: string) => (o.endsWith(unlu) ? o.slice(0, -1) + UZUN[unlu] : o);

function sozOku(soz: string, son: boolean, oncekiUnlu: boolean): string {
  // Allah lafzı: "a"sı uzun okunur ama yerleşik yazımda "Allah" kalır
  const lafza = new RegExp(`^([وفب]?)(${ISARET})[اٱ]?${ISARET}ل${ISARET}ل${ISARET}ه(${ISARET})(م?)`).exec(soz);
  const iskelet = soz.replace(new RegExp(ISARET, 'g'), '');
  if (lafza && /^([وفب]?[اٱ]لله|لله|[اٱ]للهم)$/.test(iskelet)) {
    const on = lafza[1] ? HARF[lafza[1]] + hareke(lafza[2]) : /^ل/.test(iskelet) ? 'li' : '';
    const govde = on || oncekiUnlu ? 'llah' : 'Allah';
    return on + govde + (lafza[4] ? 'umma' : son ? '' : hareke(lafza[3]));
  }
  const s = [...soz].reduce<Harf[]>((d, c) => {
    if (/[\u064b-\u0655\u0670]/.test(c) && d.length) d[d.length - 1].i += c.replace('\u0653', '');
    else d.push({ h: c, i: '' });
    return d;
  }, []);
  let o = '';
  for (let k = 0; k < s.length; k++) {
    const { h, i } = s[k], v = hareke(i), sedde = i.includes(SEDDE);
    if (h === 'ۥ' || h === 'ۦ') { if (k < s.length - 1 || !son) o = uzat(o, h === 'ۥ' ? 'u' : 'i'); continue; }
    // hemze-i vasl: söz başında okunur, bağlanınca düşer; "el-" takısı güneş harflerinde o harfe dönüşür
    if (h === 'ٱ') {
      const taki = s[k + 1]?.h === 'ل' && !hareke(s[k + 1].i), g = s[k + 2];
      if (k === 0 && !oncekiUnlu) o += taki || s[1].h === 'ل' ? 'a' : hareke(s[2]?.i) === 'u' ? 'u' : 'i';
      if (s[k + 1]?.h === 'ل' && (taki || s[k + 1].i.includes(SEDDE))) {
        if (!taki) continue; // ellezî, ellezîne
        if (GUNES.includes(g.h) && g.i.includes(SEDDE)) { o += HARF[g.h] + '-'; g.i = g.i.replace(SEDDE, ''); }
        else o += 'l-';
        k++;
      }
      continue;
    }
    if (h === 'ا') { o = /an$/.test(o) ? (son ? o.slice(0, -2) + 'ā' : o) : uzat(o, 'a'); continue; }
    const yalin = !v && !sedde && !i.includes(CEZM);
    if (yalin && /an$/.test(o) && h === 'ى') continue;
    if (yalin && o.endsWith('a') && (h === 'ى' || i.includes(HANCER))) { o = uzat(o, 'a'); continue; }
    if (yalin && o.endsWith(h === 'و' ? 'u' : 'i') && /[ويى]/.test(h)) { o = uzat(o, h === 'و' ? 'u' : 'i'); continue; }
    const uns = h === 'ى' ? 'y' : HARF[h];
    if (!uns) continue;
    const bitis = son && k === s.length - 1;
    // söz başındaki şedde önceki sözden kalan idgamdır, tek harf yazılır
    if (h === 'ة' && bitis) o += 'h';
    else if (!(k === 0 && uns === 'ʾ')) o += sedde && k > 0 ? uns + uns : uns;
    if (i.includes(HANCER)) o += 'ā';
    else if (bitis) o += '';
    else if (son && v === 'an' && k === s.length - 2) o += 'an';
    else o += v;
  }
  return o.replace(/dtt/g, 'tt').replace(/l-ʾ/g, 'l-');
}

export function okunusLatin(ar: string): string {
  const sozler = ar
    .normalize('NFC')
    // durak ve tecvid işaretleri, uzatma çizgisi
    .replace(/[\u06d6-\u06e4\u06e8-\u06ed\u200c-\u200f]/g, '')
    .replace(/\u0640([\u064b-\u0652]*)\u0654/g, 'ء$1').replace(/[\u0640\u0654]/g, '')
    .replace(/(\u064e\u0651?)آ/g, '$1ا').replace(/آ/g, 'ءَا').replace(/أ\u0670/g, 'ءَا')
    .replace(new RegExp(`(^|\\s)((?:[وفبك][\\u064e\\u0650])?)ال`, 'g'), '$1$2ٱل')
    .replace(/(^|\s)((?:[وف]\u064e)?)ا/g, '$1$2ٱ')
    .trim().split(/\s+/);
  let cikti = '';
  sozler.forEach((soz, k) => {
    const unlu = /[aiuāīū]$/.test(cikti), o = sozOku(soz, k === sozler.length - 1, unlu);
    // uzun ünlü, sakin harfe bağlanınca kısalır ("fî" + "ed-dünyâ" → "fi d-dunyā")
    if (unlu && (/^ٱ/.test(soz) || /^llah/.test(o))) cikti = cikti.replace(/[āīū]$/, (c) => KISA[c]);
    cikti += (k ? ' ' : '') + o;
  });
  return cikti.charAt(0).toUpperCase() + cikti.slice(1);
}

// Latin okunuştan Kiril: Tacikçe, Kırgızca, Rusça gibi dillerde kullanılan yaygın karşılıklar
const KIRIL: [string, string][] = [
  ['sh', 'ш'], ['kh', 'х'], ['gh', 'гъ'], ['th', 'с'], ['dh', 'з'],
  ['ā', 'а̄'], ['ī', 'ӣ'], ['ū', 'ӯ'], ['a', 'а'], ['i', 'и'], ['u', 'у'], ['ʿ', 'ъ'], ['ʾ', 'ъ'],
  ['b', 'б'], ['t', 'т'], ['ṭ', 'т'], ['j', 'дж'], ['ḥ', 'х'], ['h', 'х'], ['d', 'д'], ['ḍ', 'д'], ['r', 'р'], ['z', 'з'], ['ẓ', 'з'],
  ['s', 'с'], ['ṣ', 'с'], ['f', 'ф'], ['q', 'къ'], ['k', 'к'], ['l', 'л'], ['m', 'м'], ['n', 'н'], ['w', 'в'], ['y', 'й'],
];

export function okunusKiril(ar: string): string {
  const latin = okunusLatin(ar);
  let o = '';
  for (let k = 0; k < latin.length;) {
    const kalan = latin.slice(k).replace(/^./u, (c) => (k ? c : c.normalize('NFC').toLowerCase()));
    const es = KIRIL.find(([l]) => kalan.startsWith(l));
    o += es ? es[1] : latin[k];
    k += es ? es[0].length : 1;
  }
  return o.charAt(0).toUpperCase() + o.slice(1);
}

/**
 * Dile uygun okunuş: Türkçede el yazımı, Kiril yazılı dillerde Kiril, Arap harfli dillerde yok (metin zaten okunur).
 * `ornek` o dilin herhangi bir arayüz metnidir; yazı sistemi ondan anlaşılır, ayrı dil listesi tutulmaz.
 */
export function okunusSec(dil: string, ornek: string, ar: string, tr: string): string {
  if (dil === 'tr') return tr;
  if (/[\u0600-\u06ff]/.test(ornek)) return '';
  return /[\u0400-\u04ff]/.test(ornek) ? okunusKiril(ar) : okunusLatin(ar);
}
