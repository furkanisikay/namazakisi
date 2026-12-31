/**
 * Resimli bildirim kartının içeriği — SAF, tek kaynak (Android'de `BildirimKarti.kt` çizer,
 * iPhone'da `iosBildirimGorunusu.ts` başlık, alt başlık ve ekli resme çevirir).
 *
 * Kart yeni metin YAZMAZ: üretilmiş başlık ve gövdeyi okunur satırlara böler (gövde söz havuzundan
 * geldiyse sözün başlığı büyük satırdır). Başlıklar her
 * dilde "·" ile aynı sayıda parçaya ayrılır (nöbetçi: `bildirimKarti.test.ts`), yalnız Japonca
 * "・" kullanır. Bildirimin standart başlığı ve gövdesi DEĞİŞMEZ: bileklik, saat ve Samsung
 * Rutinler onu okur; kart yalnız ekranda çizilir.
 */
import { aktifDil, bicim, metin, sayili } from '../dil/aktifDil';
import { dakikaKisa, dakikaUzun } from '../dil/sure';
import { davetSozu, sozuAyir, type DavetSozu } from '../icerik/davetSozu';
import { kartaSigar } from '../icerik/kartSigma';
import { NAFILE_ADLARI, type NafileTuru } from '../nafile/nafileTipleri';
import type { VakitAdi } from '../types';
import { VAKIT_ADLARI } from '../utils/muhafizMetinYardimcisi';

/** Kodlar native `KartVerisi.GOKLER` / `SEKILLER` ile AYNI. */
export type KartGogu = 'imsak' | 'kusluk' | 'ogle' | 'ikindi' | 'aksam' | 'yatsi' | 'yesil' | 'seri';
export type KartSekli = 'sahur' | 'iftar' | 'konum' | 'cami' | 'yol' | 'takvim' | 'bes' | 'seri' | 'teheccud' | 'tan';

/** `type` (arayüz değil): bildirim yükü `Record<string, unknown>` ister. */
export type BildirimKarti = {
  /** Küçük sarı satır: vakit ya da konu. */
  ust: string;
  /** Büyük beyaz satır: kalan süre ya da ne olduğu. */
  buyuk: string;
  /**
   * Açılınca görünen cümle. Verilmezse native bildirimin KENDİ gövdesini yazar (ilk satır cümle,
   * kalanı künye): metin yükte yinelenmez, etkinlik adı gibi özel bilgi `data`'ya girmez.
   */
  cumle?: string;
  /** Ayet/hadis künyesi ya da ek açıklama. */
  kunye?: string;
  gok: KartGogu;
  sekil?: KartSekli;
  /** Vaktin geçen payı (0..1): çubuk ve güneşin yüksekliği. */
  ilerleme?: number;
  /** `bes` şeklinde işaretli vakit sayısı. */
  sayi?: number;
  /** Bu kadar dakika sonra bildirim kendiliğinden kalkar. */
  omurDk?: number;
};

/** Teslim edilen uyarının karta giren kısmı (`UyariTeslimi` ile yapısal uyumlu). */
export interface KartUyarisi {
  baslik: string;
  mesaj: string;
  vakit: VakitAdi;
  zaman: Date;
  yon: 'cikisaDogru' | 'girisindenItibaren';
  uyari: { kalanDk: number; olcuDk: number };
  giris?: Date;
  cikis?: Date;
  ozel?: { veri: Record<string, unknown> };
}

const GOK: Record<VakitAdi, KartGogu> = {
  imsak: 'imsak',
  gunes: 'kusluk',
  ogle: 'ogle',
  ikindi: 'ikindi',
  aksam: 'aksam',
  yatsi: 'yatsi',
};
const NAFILE_GOGU: Partial<Record<NafileTuru, KartGogu>> = { teheccud: 'yatsi', kusluk: 'kusluk', evvabin: 'aksam' };

const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[\u231A-\u23FF\u2600-\u27BF\uFE0F\u200D]/g;

/** Emoji ayıklanır (resim kartın kendisinde), baş harf büyür. */
export function kartSatiri(s: string): string {
  // U+200D yalnız emojinin parçasıysa silinir: Hint yazılarında harf birleştirir.
  const t = s.replace(EMOJI, (c, i: number) => (c === '\u200D' && !/[\uDC00-\uDFFF\uFE0F]/.test(s[i - 1] ?? '') ? c : '')).trim();
  const ilk = t.charAt(0);
  const dil = aktifDil();
  if (ilk === 'i' && (dil === 'tr' || dil === 'az')) return `\u0130${t.slice(1)}`; // noktalı büyük İ
  // Gürcücede cümle başı büyük harfle yazılmaz (Mtavruli yalnız tümü büyük metin içindir).
  return dil === 'ka' ? t : ilk.toUpperCase() + t.slice(1);
}

/** Başlığı "·" (Japoncada "・") ayraçlarından böler. */
export const baslikParcalari = (baslik: string): string[] =>
  baslik.split(/\s*[·・]\s*/).map(kartSatiri).filter(Boolean);

/** "19 dakika kaldı"; saat ve dakika birlikteyse kısa birimle "5 sa 12 dk kaldı" (tek satıra sığsın). */
const kalanSatiri = (dk: number): string =>
  kartSatiri(bicim(metin().sayac.kart.kalan, { kalan: dk < 60 || dk % 60 === 0 ? dakikaUzun(dk) : dakikaKisa(dk) }));

function gecenPay(u: KartUyarisi): { ilerleme?: number } {
  if (!u.giris || !u.cikis) return {};
  const sure = u.cikis.getTime() - u.giris.getTime();
  if (!(sure > 0)) return {};
  const pay = (u.zaman.getTime() - u.giris.getTime()) / sure;
  return { ilerleme: Math.round(Math.min(1, Math.max(0, pay)) * 100) / 100 };
}

/** Ortak teslim yolundan (muhafız, cuma, camiye gitme, takvim, sahur, yatış, nafile) geçen uyarının kartı. */
export function uyariKarti(u: KartUyarisi): BildirimKarti {
  const [p0 = kartSatiri(u.baslik), p1, p2] = baslikParcalari(u.baslik);
  const gok = GOK[u.vakit];
  const soz = sozuAyir(u.mesaj);
  const iki = (a?: string, b?: string) => [a, b].filter(Boolean).join(' · ');

  switch (u.ozel?.veri.tip) {
    case undefined:
    case 'muhafiz': {
      const ad = kartSatiri(VAKIT_ADLARI[u.vakit]);
      // Yoklamanın başlığı vaktin adını zaten söyler; üst satır girişini de yazar.
      // Gece sessizliği çapası iki parçalıdır: vakit çıkmıyor, "kaldı" denmez.
      if (p2 === undefined && u.yon === 'cikisaDogru' && !/\d/.test(p1 ?? '')) return { ust: u.giris && p1 === undefined ? `${ad} · ${saatYaz(u.giris.getTime())}` : ad, buyuk: p1 ?? p0, gok };
      if (u.yon === 'girisindenItibaren' && soz) return { ust: iki(ad, p1), buyuk: soz.baslik, cumle: soz.cumle, gok, ...gecenPay(u) };
      if (u.yon === 'girisindenItibaren') return { ust: iki(ad, p2), buyuk: p1 ?? p0, gok, ...gecenPay(u) };
      return { ust: ad, buyuk: kalanSatiri(u.uyari.olcuDk), gok, ...gecenPay(u) };
    }
    case 'cuma_hatirlatma':
      // Çağrı ile ayet birlikte sığmıyorsa kart çağrıyı yazar; ayet bildirimin kendi gövdesinde kalır.
      return { ust: p0, buyuk: kalanSatiri(u.uyari.kalanDk), ...(!kartaSigar(u.mesaj) && { cumle: u.mesaj.split('\n')[0] }), gok: 'yesil', sekil: 'cami' };
    case 'camiye_git':
      return { ust: iki(p0, p2), buyuk: p1 ?? p0, gok, sekil: 'yol' };
    case 'takvim_cakisma':
      return p2 ? { ust: iki(p0, p1), buyuk: p2, gok, sekil: 'takvim' } : { ust: p0, buyuk: p1 ?? p0, gok, sekil: 'takvim' };
    case 'oruc_sahur':
      return { ust: p0, buyuk: p1 ?? p0, gok: 'yatsi', sekil: 'sahur' };
    case 'muhasebe': {
      const sayi = /(\d)\s*\/\s*5/.exec(p0);
      // Tek eksik vaktin sorusu özet değildir: vaktin kendi göğünde sorulur.
      if (!sayi) return { ust: metin().hatirlatma.yatis.gunSonuAlarm, buyuk: p0, gok };
      return {
        ust: metin().hatirlatma.yatis.gunSonuAlarm,
        buyuk: p0,
        cumle: p1,
        kunye: u.mesaj,
        gok: 'yatsi',
        sekil: 'bes',
        sayi: Number(sayi[1]),
      };
    }
    case 'nafile': {
      const kalanDk = u.cikis ? Math.round((u.cikis.getTime() - u.zaman.getTime()) / 60_000) : 0;
      const tur = u.ozel.veri.tur as NafileTuru;
      return {
        ust: kartSatiri(NAFILE_ADLARI[tur] ?? u.baslik),
        ...(soz
          ? { buyuk: soz.baslik, cumle: soz.cumle }
          : { buyuk: kalanDk > 0 ? kalanSatiri(kalanDk) : kartSatiri(u.baslik) }),
        gok: NAFILE_GOGU[tur] ?? 'yesil',
        ...(tur === 'teheccud' && { sekil: 'teheccud' as const }),
      };
    }
    default:
      // Yatış yatsısı ve ileride eklenecek yüzeyler: konu + ne olduğu.
      return p1
        ? { ust: p0, buyuk: p1, gok }
        : { ust: kartSatiri(VAKIT_ADLARI[u.vakit]), buyuk: p0, gok };
  }
}

/** "Vakit girdi" bildirimi: durum sözcüğü giriş yönü başlığından gelir ("vakit girdi"). */
export function vakitGirdiKarti(vakit: VakitAdi, giris?: Date, soz?: DavetSozu | null): BildirimKarti {
  const durum = baslikParcalari(metin().muhafiz.baslik.giris1)[2];
  return {
    // Sabahın girişi "İmsak"tır (bildirimin başlığıyla aynı ad).
    ust: `${kartSatiri(vakit === 'imsak' ? metin().vakit.imsakVakti : VAKIT_ADLARI[vakit])}${giris ? ` ${saatYaz(giris.getTime())}` : ''}`,
    buyuk: soz?.baslik ?? durum,
    ...(soz && { cumle: soz.cumle }),
    gok: GOK[vakit],
  };
}

const saatYaz = (ms: number): string => {
  const t = new Date(ms);
  return `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
};

export function iftarGirdiKarti(aksamMs: number): BildirimKarti {
  const s = metin().sayac.iftar;
  const soz = davetSozu('iftar', new Date(aksamMs));
  return { ust: `${VAKIT_ADLARI.aksam} ${saatYaz(aksamMs)}`, buyuk: soz?.baslik ?? s.girdiGovde, cumle: soz?.cumle ?? s.govde, gok: 'aksam', sekil: 'iftar', omurDk: 10 };
}

export function sahurBittiKarti(imsakMs: number): BildirimKarti {
  const s = metin().sayac.sahur;
  const soz = davetSozu('orucBasladi', new Date(imsakMs));
  return { ust: `${metin().vakit.imsakVakti} ${saatYaz(imsakMs)}`, buyuk: soz?.baslik ?? kartSatiri(s.girdiBaslik), cumle: soz?.cumle ?? s.girdiGovde, gok: 'imsak', sekil: 'tan', omurDk: 10 };
}

/** [fark] şehir anının cümlesidir; kart kapalıyken de okunsun diye üst satıra yazılır. */
export function konumKarti(yer: string, fark?: string): BildirimKarti {
  const m = metin().konum;
  return { ust: fark ?? m.yenile.basarili, buyuk: yer, ...(fark && { cumle: m.bildirim.govde }), gok: 'ogle', sekil: 'konum' };
}

/** iPhone camiye giriş/çıkış bildirimi: üstte caminin adı, büyük satırda soru ya da "Camidesiniz". */
export function camiKarti(ad: string, baslik: string): BildirimKarti {
  return { ust: ad || metin().cami.camiVarsayilan, buyuk: baslik, gok: 'yesil', sekil: 'cami' };
}

/** Sahurun yanındaki sessiz teheccüd bildirimi. */
export function sahurTeheccuduKarti(): BildirimKarti {
  return { ust: metin().oruc.alarmAdi, buyuk: NAFILE_ADLARI.teheccud, gok: 'yatsi', sekil: 'teheccud' };
}

/** [seriSayisi] yalnız seri bu günün eksiğine bağlıysa verilir. */
export function gunSonuKarti(baslik: string, seriSayisi = 0): BildirimKarti {
  const [p0, p1] = baslikParcalari(baslik);
  const seri = seriSayisi > 1 ? kartSatiri(sayili(metin().anaEkran.genis.seriErisim, seriSayisi)) : undefined;
  return { ust: seri ?? p1 ?? metin().hatirlatma.yatis.gunSonuAlarm, buyuk: p0, gok: 'seri', sekil: 'seri' };
}

export function geceSorusuKarti(): BildirimKarti {
  return { ust: metin().vakit.adlar.yatsi, buyuk: metin().bildirim.geceSorusu.baslik, gok: 'yatsi' };
}

/** Hutbenin haftalık sorusu; üst satırda hutbenin konusu. */
export function hutbeSorusuKarti(konu: string, soru: string): BildirimKarti {
  return { ust: konu, buyuk: metin().hutbe.soru, cumle: soru, gok: 'yesil', sekil: 'cami' };
}

/** Koçun önerisi; üst satırda ilgili vakit ve (vakit sürüyorsa) saati yazar. */
export function kocKarti(o: { baslik: string; govde: string; vakit: VakitAdi | 'kusluk'; an?: number }): BildirimKarti {
  const kuslukMu = o.vakit === 'kusluk';
  const ad = kuslukMu ? NAFILE_ADLARI.kusluk : VAKIT_ADLARI[o.vakit as VakitAdi];
  return { ust: o.an === undefined ? kartSatiri(ad) : `${kartSatiri(ad)} · ${saatYaz(o.an)}`, buyuk: o.baslik, cumle: o.govde, gok: kuslukMu ? 'kusluk' : GOK[o.vakit as VakitAdi] };
}

/**
 * iPhone gövdesi. iPhone kapalı ve açık bildirime AYNI yazıyı koyar: Android'de yalnız açılınca
 * okunan ek paragraf düşer, kaynak eser adına iner ("— Buhârî"). Meal künyesi ("·") kısalmaz:
 * çeviren ve sürüm lisans gereği yazılır.
 */
export function iosGovdesi({ cumle, kunye }: BildirimKarti, govde: string): string {
  if (cumle) return [cumle, kunye].filter(Boolean).join('\n');
  const [metin, kaynak] = govde.split('\n\n')[0].split(/\n(?=[—-]\s)/);
  if (!kaynak) return metin;
  return `${metin}\n${/[·・]/.test(kaynak) ? kaynak : kaynak.replace(/([^,;]+(?:,\s*\d[^,;]*)?).*$/, '$1')}`;
}

/** iPhone'da bildirime eklenen resmin adı (`assets/bildirim/<ad>.jpg`, `ios-uret.js` üretir). */
export function kartResmi({ gok, sekil, ilerleme, sayi }: BildirimKarti): string {
  if (sekil === 'bes') return `bes_${Math.min(5, Math.max(0, sayi ?? 0))}`;
  if (sekil === 'yol' || sekil === 'takvim') return gok in VAKIT_ADLARI ? `${sekil}_${gok}` : gok;
  if (sekil) return sekil;
  // Android `KartSahnesi.IKINDI_SONU` ile aynı pay.
  return gok === 'ikindi' && (ilerleme ?? 0) >= 0.55 ? 'ikindi_son' : gok;
}
