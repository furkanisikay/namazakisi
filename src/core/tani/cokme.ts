/**
 * Uygulamanın kendiliğinden kapanması: kaydın biçimi ve "sorulsun mu?" kararı (saf).
 * Yakalayan ve saklayan taraf `domain/services/CokmeKaydiServisi`.
 */

export interface CokmeKaydi {
  /** `donma`: ekran yanıt vermeyince sistemin kapatması (Android ANR). */
  tur: 'kapanma' | 'donma';
  zaman: number;
  mesaj: string;
  yigin: string;
  /** Kişi o sırada uygulamaya bakıyor muydu? Arka plandaki kapanma SORULMAZ. */
  onPlanda: boolean;
  surum?: string;
}

export interface CokmeDefteri {
  kayitlar: CokmeKaydi[];
  /** Sorulmuş hataların imzaları: aynı hata ikinci kez sorulmaz. */
  sorulanlar: string[];
  sonSoru: number;
}

export const BOS_DEFTER: CokmeDefteri = { kayitlar: [], sorulanlar: [], sonSoru: 0 };

export const YIGIN_SINIRI = 4000;
const KAYIT_SINIRI = 5;
const IMZA_SINIRI = 30;
const SORU_ARALIGI_MS = 7 * 24 * 60 * 60 * 1000;
/** Aynı çökmeyi JS ve sistem ayrı ayrı yazar; bu kadar yakınsa tek olaydır. */
const AYNI_OLAY_MS = 2 * 60 * 1000;

/** Ham sözlüğü (dosya ya da native köprü) kayda çevirir; tanınmıyorsa `null`. */
export function cokmeCoz(ham: unknown): CokmeKaydi | null {
  if (!ham || typeof ham !== 'object') return null;
  const h = ham as Record<string, unknown>;
  if (typeof h.zaman !== 'number' || !Number.isFinite(h.zaman)) return null;
  const dize = (d: unknown, sinir: number) => (typeof d === 'string' ? d.slice(0, sinir) : '');
  return {
    tur: h.tur === 'donma' ? 'donma' : 'kapanma',
    zaman: h.zaman,
    mesaj: dize(h.mesaj, 500),
    yigin: dize(h.yigin, YIGIN_SINIRI),
    onPlanda: h.onPlanda === true,
    ...(typeof h.surum === 'string' ? { surum: h.surum } : {}),
  };
}

/** Sayılar (adres, satır, kimlik) atılır: aynı hata her seferinde aynı imzayı verir. */
export function cokmeImzasi(k: CokmeKaydi): string {
  const ilkKare = k.yigin.split('\n').find((s) => /^\s*at |#\d/.test(s)) ?? '';
  return `${k.tur}|${k.mesaj.split('\n')[0]}|${ilkKare.trim()}`.replace(/0x[0-9a-f]+|\d+/gi, '#').slice(0, 200);
}

/** JS kaydı varsa sistemin aynı olaya ait kaydı atılır (JS yığını okunur, sistemin yığını okunmaz). */
export function olaylariBirlestir(js: CokmeKaydi | null, sistem: CokmeKaydi[]): CokmeKaydi[] {
  if (!js) return sistem;
  return [...sistem.filter((s) => Math.abs(s.zaman - js.zaman) > AYNI_OLAY_MS), js].sort((a, b) => a.zaman - b.zaman);
}

/** Yeni kayıtları deftere işler ve kişiye sorulacak kaydı (yoksa `null`) seçer. */
export function deftereIsle(
  defter: CokmeDefteri,
  yeniler: CokmeKaydi[],
  simdi: Date,
  sorulabilir: boolean,
): { defter: CokmeDefteri; sorulacak: CokmeKaydi | null } {
  const kayitlar = [...defter.kayitlar, ...yeniler].slice(-KAYIT_SINIRI);
  const son = [...yeniler].reverse().find((k) => k.onPlanda && !defter.sorulanlar.includes(cokmeImzasi(k))) ?? null;
  const gecen = simdi.getTime() - defter.sonSoru;
  // `gecen < 0`: telefonun saati geri alınmış; soru sonsuza dek susmasın.
  if (!son || !sorulabilir || (gecen >= 0 && gecen < SORU_ARALIGI_MS)) {
    return { defter: { ...defter, kayitlar }, sorulacak: null };
  }
  return {
    defter: { kayitlar, sorulanlar: [...defter.sorulanlar, cokmeImzasi(son)].slice(-IMZA_SINIRI), sonSoru: simdi.getTime() },
    sorulacak: son,
  };
}
