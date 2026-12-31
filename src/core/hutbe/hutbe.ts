/**
 * Cuma hutbesi — SAF çekirdek: paket doğrulama, telefondaki birikim, hafta ve hutbe saati kuralları.
 *
 * Paketi `.github/workflows/hutbe.yml` üretir (`scripts/hutbe/hutbe_uret.py`), uygulama jsDelivr'dan
 * okur. Öz hutbenin KENDİ ayeti, hadisi ve cümleleridir; yoksa yalnız tam metin gösterilir.
 */
import { gunEkle, ISOTarihiDateNesnesiNeCevir, tarihiISOFormatinaCevir } from '../utils/TarihYardimcisi';

export type HutbeDili = 'tr' | 'en';

export interface KunyeliSoz {
  metin: string;
  kunye: string;
}
export interface HutbeOzu {
  sozler: string[];
  ayet: KunyeliSoz | null;
  hadis: KunyeliSoz | null;
  soru: string | null;
}
export interface Hutbe {
  /** Okunduğu cuma (YYYY-MM-DD). */
  tarih: string;
  baslik: string;
  metin: string[];
  dipnot: string[];
  /** Kaynak belgesi ve sesi; yalnız Diyanet'in kendi adresi. */
  belge: string | null;
  ses: string | null;
  oz: HutbeOzu | null;
}
export interface HutbePaketi {
  /** Hak sahibi itiraz etti: tam metin telefondan da kalkar, konu ve öz kalır. */
  kapali: boolean;
  hutbeler: Hutbe[];
}
export interface HutbeArsivi extends HutbePaketi {
  /** Son ağ denemesi (ms). */
  sonDeneme: number;
}
/** `acik` ve `dil` boşsa ülkeden ve arayüz dilinden gelir. */
export interface HutbeAyarlari {
  acik?: boolean;
  dil?: HutbeDili;
  /** Haftanın sorusu çarşamba akşamı hatırlatılsın. */
  soru?: boolean;
  /** Cuma camide telefonla oynayana hatırlatma. */
  telefon?: boolean;
  buyukYazi?: boolean;
}

export const BOS_ARSIV: HutbeArsivi = { kapali: false, hutbeler: [], sonDeneme: 0 };
/** Bir yılın hutbesi ~300 KB. */
const ARSIV_SINIRI = 52;
const SAAT = 3_600_000;
const DAKIKA = 60_000;
const KAYNAK = /^https:\/\/dinhizmetleri\.diyanet\.gov\.tr\//;

const metinMi = (d: unknown): d is string => typeof d === 'string' && d.trim() !== '';
const metinler = (d: unknown): string[] => (Array.isArray(d) ? d.filter(metinMi) : []);
const adres = (d: unknown): string | null => (typeof d === 'string' && KAYNAK.test(d) ? d : null);

function kunyeli(d: unknown): KunyeliSoz | null {
  const k = d as KunyeliSoz | null;
  return metinMi(k?.metin) && metinMi(k.kunye) ? { metin: k.metin, kunye: k.kunye } : null;
}

function hutbeyiCoz(d: unknown): Hutbe | null {
  const h = d as Record<string, unknown> | null;
  if (!h || typeof h !== 'object' || !metinMi(h.baslik) || !/^\d{4}-\d{2}-\d{2}$/.test(String(h.tarih))) return null;
  const o = h.oz as Record<string, unknown> | null | undefined;
  const oz: HutbeOzu = { sozler: metinler(o?.sozler).slice(0, 3), ayet: kunyeli(o?.ayet), hadis: kunyeli(o?.hadis), soru: metinMi(o?.soru) ? o.soru : null };
  return {
    tarih: String(h.tarih),
    baslik: h.baslik,
    metin: metinler(h.metin),
    dipnot: metinler(h.dipnot),
    belge: adres(h.belge),
    ses: adres(h.ses),
    oz: ozKartlari(oz).length ? oz : null,
  };
}

/** Ağdan ya da diskten gelen ham paket; tanınmıyorsa `null` (telefondaki birikim ezilmesin). */
export function hutbePaketiniCoz(ham: unknown): HutbePaketi | null {
  const p = ham as { surum?: unknown; kapali?: unknown; hutbeler?: unknown } | null;
  if (p?.surum !== 1 || !Array.isArray(p.hutbeler)) return null;
  return { kapali: p.kapali === true, hutbeler: p.hutbeler.map(hutbeyiCoz).filter((h) => h !== null) };
}

/** Yeni paketi birikime katar: aynı tarih yenilenir, eskiler kalır, yeniden eskiye sıralanır. */
export function arsiveKat(arsiv: HutbeArsivi, paket: HutbePaketi, simdi: Date): HutbeArsivi {
  const harita = new Map([...arsiv.hutbeler, ...paket.hutbeler].map((h) => [h.tarih, h]));
  const hutbeler = [...harita.values()].sort((a, b) => b.tarih.localeCompare(a.tarih)).slice(0, ARSIV_SINIRI);
  return {
    kapali: paket.kapali,
    sonDeneme: simdi.getTime(),
    hutbeler: paket.kapali ? hutbeler.map((h) => ({ ...h, metin: [], dipnot: [], ses: null })) : hutbeler,
  };
}

/** İçinde bulunulan haftanın cuması: cuma günü bugün, diğer günler geçen cuma. */
export function sonCuma(simdi: Date): string {
  return gunEkle(tarihiISOFormatinaCevir(simdi), -((simdi.getDay() + 2) % 7));
}

/** Hutbe perşembe öğleden sonra yüklenir; o andan başlayarak ertesi günün hutbesi beklenir. */
function beklenenCuma(simdi: Date): string {
  const persembe = simdi.getDay() === 4 && simdi.getHours() >= 14;
  return persembe ? gunEkle(tarihiISOFormatinaCevir(simdi), 1) : sonCuma(simdi);
}

/** Ağa çıkılsın mı? Beklenen hutbe yoksa saatte bir; varsa günde bir (düzeltilen ya da kaldırılan söz aynı hafta ulaşsın). */
export function hutbeIndirilsinMi(arsiv: HutbeArsivi, simdi: Date): boolean {
  const gecen = simdi.getTime() - arsiv.sonDeneme;
  if (gecen < 0) return true; // saat geri alınmış
  const [yeni] = arsiv.hutbeler;
  if (!yeni || yeni.tarih < beklenenCuma(simdi)) return gecen >= SAAT;
  return gecen >= 24 * SAAT;
}

/** Hutbe kabaca bu aralıkta okunur (öğleden sonra; camiye göre değişir). */
export const HUTBE_BASI_DK = -5;
export const HUTBE_SONU_DK = 30;

export function hutbeOkunuyorMu(simdi: Date, ogle: Date | null): boolean {
  if (!ogle || simdi.getDay() !== 5) return false;
  const dk = (simdi.getTime() - ogle.getTime()) / DAKIKA;
  return dk >= HUTBE_BASI_DK && dk <= HUTBE_SONU_DK;
}

/**
 * Telefonu bırakma hatırlatması yalnız hutbenin neredeyse kesin okunduğu aralıkta: iç ezanı ve
 * ilk sünneti bekler, farzdan önce biter.
 */
export const hutbeTelefonPencereleri = (gunler: readonly { cuma: boolean; girisler: { ogle: number } }[]) =>
  gunler.filter((g) => g.cuma && Number.isFinite(g.girisler.ogle)).map((g) => ({ bas: g.girisler.ogle + 7 * DAKIKA, son: g.girisler.ogle + 22 * DAKIKA }));

/** Dakikada ~200 sözcük. */
export const okumaDakikasi = (h: Hutbe): number =>
  Math.max(1, Math.round(h.metin.join(' ').split(/\s+/).length / 200));

/** Haftanın sorusu: hutbeden sonraki çarşamba 20.15. */
export function soruZamani(tarih: string): Date {
  const gun = ISOTarihiDateNesnesiNeCevir(gunEkle(tarih, 5));
  gun.setHours(20, 15, 0, 0);
  return gun;
}

const USTLER = /[¹²³⁴⁵⁶⁷⁸⁹⁰]+/g;

export interface MetinParcasi {
  metin: string;
  /** Öze giren sözün sırası; değilse `null`. */
  soz: number | null;
}

/** Paragrafı öze giren sözlerin yerlerine göre böler. Dipnot rakamı aramayı bölmez, ekranda kalır. */
export function paragrafiBol(paragraf: string, sozler: readonly string[]): MetinParcasi[] {
  // Rakamsız metindeki her harfin asıl metindeki yeri.
  const yerler: number[] = [];
  let yalin = '';
  let son = 0;
  for (const u of paragraf.matchAll(USTLER)) {
    for (let i = son; i < u.index; i++) yerler.push(i);
    yalin += paragraf.slice(son, u.index);
    son = u.index + u[0].length;
  }
  for (let i = son; i < paragraf.length; i++) yerler.push(i);
  yalin += paragraf.slice(son);

  const aralik = sozler
    .map((s, soz) => ({ soz, bas: yalin.indexOf(s), boy: s.length }))
    .filter((a) => a.bas >= 0)
    .map((a) => ({ soz: a.soz, bas: yerler[a.bas], son: yerler[a.bas + a.boy - 1] + 1 }))
    .sort((a, b) => a.bas - b.bas);

  const parcalar: MetinParcasi[] = [];
  let imlec = 0;
  for (const a of aralik) {
    if (a.bas < imlec) continue; // iç içe söz (ayetin içindeki cümle) ikinci kez boyanmaz
    if (a.bas > imlec) parcalar.push({ metin: paragraf.slice(imlec, a.bas), soz: null });
    parcalar.push({ metin: paragraf.slice(a.bas, a.son), soz: a.soz });
    imlec = a.son;
  }
  if (imlec < paragraf.length) parcalar.push({ metin: paragraf.slice(imlec), soz: null });
  return parcalar;
}

/** Özdeki bütün sözler, ekrandaki kart sırasıyla. */
export function ozKartlari(oz: HutbeOzu): { metin: string; tur: 'soz' | 'ayet' | 'hadis'; kunye?: string }[] {
  return [
    ...oz.sozler.map((metin) => ({ metin, tur: 'soz' as const })),
    ...(oz.ayet ? [{ ...oz.ayet, tur: 'ayet' as const }] : []),
    ...(oz.hadis ? [{ ...oz.hadis, tur: 'hadis' as const }] : []),
  ];
}

/** Ortak hutbe yalnız Türkiye'de kendiliğinden açıktır: başka ülkede cami kendi hutbesini okur. */
export const hutbeAcikMi = (a: HutbeAyarlari, ulke: string | null): boolean => a.acik ?? ulke === 'TR';
export const hutbeDili = (a: HutbeAyarlari, arayuz: string): HutbeDili => a.dil ?? (arayuz === 'tr' ? 'tr' : 'en');
