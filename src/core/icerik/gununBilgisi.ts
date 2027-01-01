/**
 * "Bunu biliyor muydunuz?" havuzu: namazda söylenenlerin anlamı (her dilde, rehberin hazır metni) ve
 * yalnız Türkçede kaynaklı kısa bilgiler (`data/bilgiHavuzu.ts`). SAF; seçim ayetle aynı sıradan (`gununAyeti.ts`).
 */
import { BILGI_HAVUZU } from '../data/bilgiHavuzu';
import { bicim, sozluk } from '../dil/aktifDil';
import type { DilKodu } from '../dil/diller';
import { OKUMALAR, type Satir } from '../rehber/okumalar';
import { okunusSec } from '../rehber/okunus';

export interface GununBilgisi {
  id: string;
  soru: string;
  /** Soru görünmeden de anlaşılan cevap. */
  cevap: string;
  /** Ayetin altında tek cümle ("İkisi"): namaz sözünde söz ile anlamı bir arada. */
  cumle: string;
  /** Kaynağı; namaz sözünde sözün kendisi. */
  kunye: string;
  /** Namaz sözünde "Namaz rehberi"; kaynak künyedeyse `null`. */
  kaynak: string | null;
}

/** Anlamı kilit ekranına sığan sözler: [anlam anahtarı, okunan satırlar]. Ortasından başlayan ("ve …") satır girmez. */
export const SOZLER = [
  ['tekbir', OKUMALAR.tekbir],
  ['subhaneke', OKUMALAR.subhaneke.slice(0, 2)],
  ['euzuBesmele', OKUMALAR.euzuBesmele],
  ['amin', OKUMALAR.amin],
  ['ruku', OKUMALAR.ruku],
  ['semi', OKUMALAR.semi],
  ['rabbena', OKUMALAR.rabbena],
  ['secde', OKUMALAR.secde],
  ['sehadet', OKUMALAR.sehadet],
  ['salavat', OKUMALAR.salavat],
  ['rabbenaAtina', OKUMALAR.rabbenaAtina.slice(0, 1)],
  ['selam', OKUMALAR.selam],
  ['entesselam', OKUMALAR.entesselam],
  ['subhanallah', OKUMALAR.subhanallah],
  ['elhamdulillah', OKUMALAR.elhamdulillah],
  ['ilahYok', OKUMALAR.tevhid],
  ['istigfar', OKUMALAR.istigfar],
  ['ecirna', OKUMALAR.ecirna],
  ['cennet', OKUMALAR.cennet],
] as const satisfies readonly (readonly [string, readonly Satir[]])[];

const TDV = 'TDV İslâm Ansiklopedisi'; // dil-haric: yalnız Türkçede görünen kaynak adı

/**
 * Dilin bilgi havuzu. Boyu TEKTİR: "Sırayla"da bilgi yalnız tek sıralara düşer, çift boylu havuzun
 * yarısı hiç görünmezdi (nöbetçi `gununBilgisi.test.ts`).
 */
export function bilgiHavuzu(dil: DilKodu): readonly GununBilgisi[] {
  const s = sozluk(dil);
  const anlamlar = s.rehber.sayfa.anlam;
  const sozler = SOZLER.map(([anahtar, satirlar]: readonly [(typeof SOZLER)[number][0], readonly Satir[]]): GununBilgisi => {
    const ar = satirlar.map((x) => x.ar).join(' ');
    // Arap harfli dilde okunuş yazılmaz, sözün kendisi okunur.
    const soz = satirlar.map((x) => okunusSec(dil, anlamlar.tekbir, x.ar ?? '', x.tr)).join(' ').trim() || ar;
    const anlam = anlamlar[anahtar];
    return {
      id: `soz-${anahtar}`,
      soru: bicim(s.gununAyeti.bilgi.neDemek, { soz }),
      cevap: anlam,
      cumle: `${soz}: ${anlam}`,
      kunye: soz,
      kaynak: s.rehber.baslik,
    };
  });
  if (dil !== 'tr') return sozler;
  return [...sozler, ...BILGI_HAVUZU.map((k) => ({ id: k.id, soru: k.soru, cevap: k.cevap, cumle: k.cevap, kunye: k.kunye ?? TDV, kaynak: null }))];
}
