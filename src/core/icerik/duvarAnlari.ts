/**
 * Duvar kâğıdı ANLARI (SAF): namazda, camide, cuma, cuma çıkışı, iftar ve bayram. An sürerken
 * günlük zeminin yerine o anın çizilmiş sahnesi, günün ayetinin yerine o ana uygun ayet ve üstte
 * kısa durum yazısı gelir; ayet hiçbir anda kaybolmaz (sahip kararı 2026-12-25).
 *
 * İki kaynak: saatle bilinen anlar (cuma, çıkış, iftar, bayram) PENCERE olarak yüke yazılır;
 * namazda ve camide yalnız native bilir (Android `NamazModu`/`CamiDepo`, iPhone'da Kısayollar
 * eyleminin "An" seçeneği). Native vakit hesaplamaz, ayet seçmez.
 * Kurallar üç yerde ikizdir (Kotlin `DuvarAnlari`, Swift `DuvarAnlari`); eşlik
 * `duvarTasarimOrnegi > an` ile denetlenir. Ayrıntı: `docs/ajan/gunun-ayeti.md > Anlar`.
 */
import { Coordinates } from 'adhan';
import { sozluk } from '../dil/aktifDil';
import type { DilKodu } from '../dil/diller';
import { ozelGunBul, ramazanGunuMu } from '../samimiyet/ozelGunler';
import { aktifPrayerTimes } from '../vakit/aktifHesap';
import {
  EN_DAR_BANT,
  izinliBantlar,
  vaktinGogu,
  yaziYerlesimi,
  type DuvarEkrani,
  type DuvarGogu,
  type DuvarPlatformu,
  type GunVakitleri,
  type SaatAlani,
} from './duvarTasarimi';
import { anAyetiGorunumu, isoGun, type GununAyetiPlanKaydi } from './gununAyeti';

export type DuvarAni = 'namazda' | 'camide' | 'cuma' | 'cikis' | 'iftar' | 'bayram';
export const DUVAR_ANLARI: readonly DuvarAni[] = ['namazda', 'camide', 'cuma', 'cikis', 'iftar', 'bayram'];

export interface DuvarAnAyari {
  acik: boolean;
  /** Durum yazısı ("Namazdasın") görünsün mü; kapalıyken sahne ve ayet kalır. */
  durum: boolean;
  /** Durum yazısının DİKEY MERKEZİ (ekran kesri); `null` = ayetin hemen üstünde. Kilit ve ana ayrı. */
  kilitY: number | null;
  anaY: number | null;
}

export const VARSAYILAN_AN: DuvarAnAyari = { acik: true, durum: true, kilitY: null, anaY: null };

export function anAyariNormalize(ham: unknown): DuvarAnAyari {
  const k = (ham && typeof ham === 'object' ? ham : {}) as Record<string, unknown>;
  const y = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null);
  return { acik: k.acik !== false, durum: k.durum !== false, kilitY: y(k.kilitY), anaY: y(k.anaY) };
}

// --- Pencereler --------------------------------------------------------------------------

export interface AnPenceresi {
  an: DuvarAni;
  /** Epoch ms, [bas, bit). */
  bas: number;
  bit: number;
}

const DK = 60_000;
/** Cuma sahnesi öğleden bu kadar önce başlar, bu kadar sonra yerini çıkış ayetine bırakır. */
const CUMA_ONCE_DK = 45;
const CUMA_SONRA_DK = 40;
const CIKIS_DK = 60;
const IFTAR_DK = 45;

/**
 * `gunSayisi` günün saatle bilinen anları, öncelik sırasında değil ZAMAN sırasında. Konum yoksa boş
 * (vakit bilinmez). Bayram yalnız ilk gün, imsaktan akşama; tablo dışı tarihte iftar ve bayram susar.
 */
export function anPencereleri(simdi: Date, koordinat: { lat: number; lng: number } | null, gunSayisi = 14): AnPenceresi[] {
  if (!koordinat || (koordinat.lat === 0 && koordinat.lng === 0)) return [];
  const c = new Coordinates(koordinat.lat, koordinat.lng);
  const sonuc: AnPenceresi[] = [];
  for (let i = 0; i < gunSayisi; i++) {
    const gun = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate() + i, 12);
    const iso = isoGun(gun);
    const cuma = gun.getDay() === 5;
    const ramazan = ramazanGunuMu(iso);
    const tur = ozelGunBul(iso)?.tur;
    const dun = ozelGunBul(isoGun(new Date(gun.getFullYear(), gun.getMonth(), gun.getDate() - 1)))?.tur;
    const bayram = (tur === 'ramazanBayrami' || tur === 'kurbanBayrami') && dun !== tur;
    if (!cuma && !ramazan && !bayram) continue;
    const v = aktifPrayerTimes(c, gun);
    const [imsak, ogle, aksam] = [v.fajr, v.dhuhr, v.maghrib].map((t) => t.getTime());
    if (bayram) sonuc.push({ an: 'bayram', bas: imsak, bit: aksam });
    if (cuma) {
      sonuc.push({ an: 'cuma', bas: ogle - CUMA_ONCE_DK * DK, bit: ogle + CUMA_SONRA_DK * DK });
      sonuc.push({ an: 'cikis', bas: ogle + CUMA_SONRA_DK * DK, bit: ogle + (CUMA_SONRA_DK + CIKIS_DK) * DK });
    }
    if (ramazan) sonuc.push({ an: 'iftar', bas: aksam, bit: aksam + IFTAR_DK * DK });
  }
  return sonuc.filter((p) => p.bit > simdi.getTime());
}

/** Native'in bildiği haller: bitiş anı (epoch ms) ya da `null`. */
export interface NativeAnDurumu {
  namazda: number | null;
  camide: number | null;
  /** Camideki kayıt cuma için mi? */
  camideCuma: boolean;
}

export const NATIVE_DURUM_YOK: NativeAnDurumu = { namazda: null, camide: null, camideCuma: false };

/**
 * O anki an: camide → namazda → pencereler; cuma saatinde ikisi de cuma sahnesidir. Üst üste binen pencerede
 * en son başlayan (bayram gününe denk gelen cuma). Yoksa `null` (günün ayeti).
 */
export function anSec(simdiMs: number, pencereler: readonly AnPenceresi[], durum: NativeAnDurumu): DuvarAni | null {
  const pencere = pencereler
    .filter((p) => p.bas <= simdiMs && simdiMs < p.bit)
    .reduce<AnPenceresi | null>((a, b) => (a && a.bas >= b.bas ? a : b), null);
  if (durum.camide !== null && durum.camide > simdiMs) return durum.camideCuma || pencere?.an === 'cuma' ? 'cuma' : 'camide';
  if (durum.namazda !== null && durum.namazda > simdiMs) return pencere?.an === 'cuma' ? 'cuma' : 'namazda';
  return pencere?.an ?? null;
}

/** `simdiMs`'den sonraki ilk an sınırı (pencere başı/sonu, native hâlin bitişi); yoksa `null`. */
export function sonrakiAnSiniri(simdiMs: number, pencereler: readonly AnPenceresi[], durum: NativeAnDurumu): number | null {
  const sinirlar = [...pencereler.flatMap((p) => [p.bas, p.bit]), durum.namazda, durum.camide].filter((t): t is number => t !== null && t > simdiMs);
  return sinirlar.length ? Math.min(...sinirlar) : null;
}

// --- İçerik ------------------------------------------------------------------------------

/** Plan kaydıyla aynı biçim (`gun` = anın adı, `baslangicMs` = 0): native aynı ayrıştırıcıyla okur. */
export interface AnIcerigi extends Omit<GununAyetiPlanKaydi, 'kutuSoru' | 'kutuAyet'> {
  durum: string;
}

/** Anın etkin dildeki durum yazısı (ibadete çağrı ve selam: "sen", geleneksel kalıp). */
export function anDurumYazisi(an: DuvarAni, dil: DilKodu): string {
  const s = sozluk(dil);
  switch (an) {
    case 'namazda':
      return s.gununAyeti.an.namazda;
    case 'camide':
      return s.gununAyeti.an.camide;
    case 'cuma':
      return s.samimiyet.selamlar.cuma;
    case 'cikis':
      return s.samimiyet.kabulDuasi;
    case 'iftar':
      return s.samimiyet.selamlar.iftar;
    case 'bayram':
      return s.samimiyet.selamlar.bayram;
  }
}

export const anIcerigi = (an: DuvarAni, dil: DilKodu): AnIcerigi => ({
  gun: an,
  baslangicMs: 0,
  ...anAyetiGorunumu(an, dil),
  durum: anDurumYazisi(an, dil),
});

export const anIcerikleri = (dil: DilKodu): Record<DuvarAni, AnIcerigi> => ({
  namazda: anIcerigi('namazda', dil),
  camide: anIcerigi('camide', dil),
  cuma: anIcerigi('cuma', dil),
  cikis: anIcerigi('cikis', dil),
  iftar: anIcerigi('iftar', dil),
  bayram: anIcerigi('bayram', dil),
});

// --- Yerleşim ----------------------------------------------------------------------------

type Bant = readonly [number, number];

/** Sahne resimlerinin boyutu ve konunun (seccade, mihrap, cami) resimdeki üst sınırı. */
export const AN_RESMI = { genislik: 1080, yukseklik: 2400, konuUst: 0.61 } as const;
/** Durum yazısı ile ayet arasındaki en az boşluk (ekran kesri). */
export const DURUM_BOSLUGU = 0.012;
/** Yazı konuya değince arkasına konan siyah perdenin opaklığı. */
export const AN_PERDESI = 0.5;
/** Durum yazısı: boy ve ayete uzaklık 412 tasarım px (`YAZI_TASARIM_GENISLIGI`), satır yüksekliği boyun katı. */
export const DURUM_OLCULERI = { boyut: 17, satir: 1.3, alt: 12, renk: '#FFE3A6' } as const;
/** Konunun üstünde kalmak için yazı bu adımlarla küçülür; sığmazsa bantların tamamı denenir. */
export const DAR_ADIMLAR: readonly number[] = [1, 0.94, 0.88, 0.82, 0.76, 0.7];

/**
 * Anda ayet saatin üstüne ya da altına, konunun üstüne oturur; yanlış tahmin ayeti saatin altında bırakır.
 * Ölçülmemiş Android kilidinde saatin yeri markaya göre: Pixel ve AOSP kilit ekranını kullananlar ortada büyük saat (tarih satırı en
 * üstte, `UST_SINIR`'a kadar), öteki arayüzler (One UI, HyperOS…) saati üst üçte birde tutar.
 */
export const AN_SAATI = { orta: [0.33, 0.65], ust: [0.08, 0.33], ustSinir: 0.135, ortaMarkalar: ['google', 'Android', 'motorola', 'Sony', 'Nokia', 'Fairphone'] } as const;

/** Bu markanın kilit saati üstte mi? Bilinmeyen marka üstte sayılır. */
export const saatiUstte = (marka: string): boolean => !(AN_SAATI.ortaMarkalar as readonly string[]).includes(marka);

export const anSaatAlani = (platform: DuvarPlatformu, ekran: DuvarEkrani, saatAlani: SaatAlani | null, ustte: boolean): SaatAlani | null =>
  platform === 'android' && ekran === 'kilit' ? (saatAlani ?? (ustte ? AN_SAATI.ust : AN_SAATI.orta)) : saatAlani;

/** Anın yazı bantları: `izinliBantlar`, Android kilidinde tarih satırının altından başlar. */
export function anBantlari(platform: DuvarPlatformu, ekran: DuvarEkrani, saatAlani: SaatAlani | null, ustte: boolean): readonly Bant[] {
  const bantlar = izinliBantlar(platform, ekran, anSaatAlani(platform, ekran, saatAlani, ustte));
  if (platform !== 'android' || ekran !== 'kilit') return bantlar;
  const dar = bantlar.map((b): Bant => [Math.max(b[0], AN_SAATI.ustSinir), b[1]]).filter((b) => b[1] - b[0] >= EN_DAR_BANT);
  return dar.length ? dar : bantlar;
}

/** Resmin ekrandaki yeri: ekranı kaplar, ALTA yaslanır (konu hep görünür), yatayda ortalanır. */
export function anResmiYerlesimi(ekranG: number, ekranY: number): { sol: number; ust: number; genislik: number; yukseklik: number } {
  const olcek = Math.max(ekranG / AN_RESMI.genislik, ekranY / AN_RESMI.yukseklik);
  const genislik = AN_RESMI.genislik * olcek;
  const yukseklik = AN_RESMI.yukseklik * olcek;
  return { sol: (ekranG - genislik) / 2, ust: ekranY - yukseklik, genislik, yukseklik };
}

/** Konunun ekrandaki üst sınırı (kesir); geniş ekranda resim üstten kırpıldığı için yukarı kayar. */
export const konuUstu = (ekranG: number, ekranY: number): number => {
  const r = anResmiYerlesimi(ekranG, ekranY);
  return (r.ust + AN_RESMI.konuUst * r.yukseklik) / ekranY;
};

/** Bantların konunun üstünde kalan parçaları (`EN_DAR_BANT`'tan ince olan düşer). */
export const konuUstuBantlar = (bantlar: readonly Bant[], konu: number): Bant[] =>
  bantlar.map((b): Bant => [b[0], Math.min(b[1], konu)]).filter((b) => b[1] - b[0] >= EN_DAR_BANT);

/** En yüksek bandın ortası (eşitlikte üstteki). */
export const enGenisOrta = (bantlar: readonly Bant[]): number => {
  const b = bantlar.reduce((a, x) => (x[1] - x[0] > a[1] - a[0] ? x : a));
  return (b[0] + b[1]) / 2;
};

export interface YerlesimAsamasi {
  adimlar: readonly number[];
  arapca: boolean;
  merkez: number;
  bantlar: readonly Bant[];
}

/**
 * Denenecek yerleşimler, sırayla (ilk sığan kazanır; hiçbiri sığmazsa son aşamanın son adımı en geniş
 * bandın üstüne yaslanır). Olağan duvar kâğıdında: seçili Arapça ile bütün küçültmeler, sonra Arapçasız.
 * Anda ve kullanıcı ayetin yerini seçmemişse önce konunun üstündeki bantlar (`darBantlar`).
 */
export function yerlesimAsamalari(g: {
  arapca: boolean;
  mealVar: boolean;
  merkez: number;
  bantlar: readonly Bant[];
  adimlar: readonly number[];
  darBantlar: readonly Bant[];
}): YerlesimAsamasi[] {
  const arapcalar = g.arapca && g.mealVar ? [true, false] : [g.arapca || !g.mealVar];
  const dar = g.darBantlar.length
    ? arapcalar.map((arapca) => ({ adimlar: DAR_ADIMLAR, arapca, merkez: enGenisOrta(g.darBantlar), bantlar: g.darBantlar }))
    : [];
  return [...dar, ...arapcalar.map((arapca) => ({ adimlar: g.adimlar, arapca, merkez: g.merkez, bantlar: g.bantlar }))];
}

/** Bantlardan [ust, alt] aralığını iki yanda `DURUM_BOSLUGU` payla çıkarır. */
export const banttanCikar = (bantlar: readonly Bant[], ust: number, alt: number): Bant[] =>
  bantlar
    .flatMap((b): Bant[] => [
      [b[0], Math.min(b[1], ust - DURUM_BOSLUGU)],
      [Math.max(b[0], alt + DURUM_BOSLUGU), b[1]],
    ])
    .filter((b) => b[1] - b[0] > 0);

/**
 * Ayrı taşınan durum yazısının üst kenarı: ayetin kapladığı yer çıkarılmış bantlarda istenen merkeze en
 * yakın yer. Sığmıyorsa `null` (yazı ayetin üstüne, aynı bloğa döner).
 */
export const durumYeri = (merkez: number, yukseklik: number, bantlar: readonly Bant[], ayetUst: number, ayetAlt: number): number | null =>
  yaziYerlesimi(merkez, yukseklik, banttanCikar(bantlar, ayetUst, ayetAlt))?.ust ?? null;

/** Yazı kutusunun altı konuya değiyor mu (arkasına perde gerekir)? */
export const konuyaDegiyor = (alt: number, konu: number): boolean => alt > konu + 0.005;

/** Işığı vakte göre değişen sahneler: gök → dosya; listede olmayan gök anın gündüz resmini kullanır. */
const ISIKLI_RESIMLER = {
  namazda: { imsak: 'namazda-imsak', aksam: 'namazda-aksam', yatsi: 'namazda-yatsi' },
  camide: { imsak: 'camide-gece', aksam: 'camide-gece', yatsi: 'camide-gece' },
  bayram: { imsak: 'bayram-imsak' },
} as const;
export type AnResmi = Exclude<DuvarAni, 'cikis'> | 'namazda-imsak' | 'namazda-aksam' | 'namazda-yatsi' | 'camide-gece' | 'bayram-imsak';

/** Bu kadar eski vakitler (plan bitmiş) güneşin yerini söyleyemez. */
const VAKIT_OMRU_MS = 25 * 60 * DK;

/**
 * Sahne resminin dosya adı (`assets/duvar-anlar/<ad>.webp`): pencereden görünen gök o anın göğüdür. `v` =
 * geçerli namaz gününün vakitleri; yoksa ya da eskiyse gündüz resmi. Çıkış cumanın sahnesini kullanır.
 */
export function anResmi(an: DuvarAni, simdiMs: number, v: GunVakitleri | null): AnResmi {
  const ad = an === 'cikis' ? 'cuma' : an;
  if (!v || simdiMs - v[0] >= VAKIT_OMRU_MS) return ad;
  const isiklar: Partial<Record<DuvarGogu, AnResmi>> = ad in ISIKLI_RESIMLER ? ISIKLI_RESIMLER[ad as keyof typeof ISIKLI_RESIMLER] : {};
  return isiklar[vaktinGogu(simdiMs, v)] ?? ad;
}

