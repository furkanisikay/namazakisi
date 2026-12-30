/**
 * Günün ayeti — SAF seçim ve görünüm (widget, duvar kâğıdı ve uygulama aynı kaynaktan).
 *
 * Gün NAMAZ GÜNÜDÜR (sahip kararı 2026-10-24): ayet imsakta değişir; gece yarısından sonra
 * yatsı sürerken dünün ayeti kalır. Seçim namaz gününün tarihinden ve dilin havuzundan
 * deterministiktir: Türkçe ile İngilizce aynı havuzu paylaşır; diğer diller meali sığan alt
 * kümeden seçer (`dilHavuzu`), o yüzden aynı gün farklı ayet görebilir. Native yüzeyler ayeti
 * kendileri seçmez; JS bir sonraki günleri `gununAyetiPlani` ile yazar, onlar `baslangicMs`'i
 * geçmiş son kaydı çizer (rakiplerdeki "widget ile uygulama farklı ayet" şikâyetinin çaresi).
 *
 * Sıklık (sahip kararı 2026-12-28): ayet istenirse her vakitte ya da birkaç saatte bir değişir
 * (`AyetSikligi`); varsayılan günde birdir. Native bunu bilmez, plana gün içi kayıtlar girer.
 *
 * İçerik (sahip kararı 2026-12-29): ayet, bilgi, ikisi ya da sırayla (`GunlukIcerik`); varsayılan
 * ayettir. Bilgi `gununBilgisi.ts` havuzundandır; hadis eklenmez. Meal QuranEnc'ten, Arapça Tanzil'den birebir.
 */
import { aktifDil, bicim, sozluk, yaziyaCevir } from '../dil/aktifDil';
import type { DilKodu } from '../dil/diller';
import type { GUNUN_AYETI_KAYNAKLARI, MealDili } from '../data/gununAyetiHavuzu';
import { AYET_MEAL_PAKETLERI, ayetTemelPaketi } from '../data/ayetPaketi';
import { paketiAc } from '../dil/paketAc';
import { sureAdiTr } from '../data/sureAdlari';
import type { DuvarAni } from './duvarAnlari';
import { bilgiHavuzu, type GununBilgisi } from './gununBilgisi';

/** Verilen takvim gününün imsakı; kaynak yoksa `null` (yapısal: `ImsakSaglayici`). */
export type ImsakKaynagi = (tarih: Date) => Date | null;

/** İmsak bilinmeyen günde (konum yok) gün sınırı: yerel 05:00 (seri ile aynı yedek). */
const YEDEK_SINIR_SAATI = 5;

/**
 * Ardışık günler havuzda bu adımla ilerler; havuz boyuyla aralarında asal olduğu sürece her
 * ayet bir turda tam bir kez çıkar ve art arda iki gün yakın ayet gelmez.
 */
const ADIM = 73;

function ebob(a: number, b: number): number {
  return b === 0 ? a : ebob(b, a % b);
}

/** "YYYY-MM-DD" → 1970-01-01'den bu yana gün sayısı (saat diliminden bağımsız). */
export function gunNumarasi(namazGunu: string): number {
  const [y, a, g] = namazGunu.split('-').map(Number);
  return Math.floor(Date.UTC(y, a - 1, g) / 86_400_000);
}

/** Havuzdaki bir ayet (meal dil paketinden, `ref` ile okunur). */
export interface GununAyetiKaydi {
  /** "sûre:ayet" */
  ref: string;
  sure: number;
  ayet: number;
  /** Tanzil Uthmani, birebir. */
  ar: string;
}

type AyetKaynaklari = typeof GUNUN_AYETI_KAYNAKLARI;

/**
 * Havuz paketten tembel açılır (`core/data/ayetPaketi`, `npm run dil:paketle`): çekirdek ilk
 * kullanımda, meal yalnız istenen dilde. Bütün dillerin mealini (≈4 MB) belleğe almaz.
 */
interface AyetTemeli {
  kaynaklar: AyetKaynaklari;
  kayitlar: readonly GununAyetiKaydi[];
  /** Duvar kâğıdı anlarının ayetleri (`data/anAyetleri.ts`); günün ayeti havuzuna girmez. */
  anlar: Readonly<Record<DuvarAni, GununAyetiKaydi>>;
  anSurumleri: Readonly<Record<string, string>>;
}
let temel: AyetTemeli | null = null;
function ayetTemeli(): AyetTemeli {
  if (!temel) temel = paketiAc<AyetTemeli>(ayetTemelPaketi());
  return temel;
}

const mealHaritalari = new Map<string, Readonly<Record<string, string>>>();
function mealHaritasi(dil: MealDili): Readonly<Record<string, string>> {
  let h = mealHaritalari.get(dil);
  if (!h) {
    h = paketiAc<Record<string, string>>(AYET_MEAL_PAKETLERI[dil]());
    mealHaritalari.set(dil, h);
  }
  return h;
}

/** Bütün havuz (meali olmayan dil bunu kullanır). */
export const tumHavuz = (): readonly GununAyetiKaydi[] => ayetTemeli().kayitlar;

const mealDiliMi = (dil: DilKodu): dil is DilKodu & MealDili => dil in ayetTemeli().kaynaklar.mealler;

/** Ayetin verilen dildeki meali; meali olmayan dilde ya da kayıtta yoksa `null`. */
export function ayetMealiOku(kayit: GununAyetiKaydi, dil: DilKodu): string | null {
  return mealDiliMi(dil) ? (mealHaritasi(dil)[kayit.ref] ?? null) : null;
}

/** Dilin günün ayeti meali var mı? Yoksa (ar ve mealsiz diller: ku, tk, tt, sd, pl) yalnız Arapça gösterilir. */
export const dilinMealiVar = (dil: DilKodu): boolean => mealDiliMi(dil);

const dilHavuzlari = new Map<DilKodu, readonly GununAyetiKaydi[]>();

/**
 * Dilin ayet havuzu: o dilde meali olan kayıtlar. Meal kaynağı olmayan dil tüm havuzu
 * kullanır ve yalnız Arapçayı gösterir.
 */
export function dilHavuzu(dil: DilKodu): readonly GununAyetiKaydi[] {
  let havuz = dilHavuzlari.get(dil);
  if (!havuz) {
    havuz = mealDiliMi(dil) ? tumHavuz().filter((k) => mealHaritasi(dil)[k.ref] != null) : tumHavuz();
    dilHavuzlari.set(dil, havuz);
  }
  return havuz;
}

/** Namaz gününün ayeti. Havuz boyu `ADIM`'ın katıysa adım bir artırılır (tam tur korunur). */
export function gununAyetiKaydi(namazGunu: string, dil: DilKodu = aktifDil()): GununAyetiKaydi {
  return siradakiKayit(gunNumarasi(namazGunu), dil);
}

const siradakiKayit = (sira: number, dil: DilKodu): GununAyetiKaydi => siradan(dilHavuzu(dil), sira);

/** Değişimin sırasındaki bilgi; ana sayfa satırı her seçimde bunu gösterir. */
export const siradakiBilgi = (sira: number, dil: DilKodu = aktifDil()): GununBilgisi => siradan(bilgiHavuzu(dil), sira);

/** Havuzda `sira`ncı değişimin kaydı: bir tur bitmeden hiçbiri yinelenmez. */
function siradan<T>(havuz: readonly T[], sira: number): T {
  const n = havuz.length;
  let adim = ADIM;
  while (ebob(adim, n) !== 1) adim++;
  const i = (((sira * adim) % n) + n) % n;
  return havuz[i];
}

export interface GununAyetiGorunumu {
  ref: string;
  /** Tanzil Uthmani, birebir. */
  ar: string;
  /** Etkin dildeki meal; meali olmayan dilde `null` (yalnız Arapça gösterilir). */
  meal: string | null;
  /** "İnşirâh 94:6" / "Quran 94:6". */
  kisaKunye: string;
  /** "Rowwad Translation Center, QuranEnc 1.0.4"; meal yoksa `null`. */
  mealKaynagi: string | null;
  /** Sayfadaki tam künye (Arapça kaynağı dahil). */
  tamKunye: string;
  /** Künyedeki QuranEnc sürümü ("1.0.4"); çizimde yerel rakama çevrilmez. Meal yoksa `null`. */
  mealSurumu: string | null;
  /** Doluysa bu bir bilgidir: `ar` boş, `meal` cevap, künye kaynaktır. */
  soru?: string;
  /** "İkisi": ayetin altındaki bilgi. Yer kalmazsa o düşer, ayet kalır. */
  ek?: { soru: string; cumle: string; kunye: string };
}

/** Ne gösterilsin? */
export type GunlukIcerik = 'ayet' | 'bilgi' | 'ikisi' | 'sirayla';
export const GUNLUK_ICERIKLER: readonly GunlukIcerik[] = ['ayet', 'bilgi', 'ikisi', 'sirayla'];
export const gunlukIcerikNormalize = (ham: unknown): GunlukIcerik =>
  GUNLUK_ICERIKLER.includes(ham as GunlukIcerik) ? (ham as GunlukIcerik) : 'ayet';

export const bilgiGorunumu = (b: GununBilgisi): GununAyetiGorunumu => ({
  ref: `bilgi:${b.id}`,
  ar: '',
  meal: b.cevap,
  kisaKunye: b.kunye,
  mealKaynagi: b.kaynak,
  tamKunye: b.kaynak ? `${b.kunye} · ${b.kaynak}` : b.kunye,
  mealSurumu: null,
  soru: b.soru,
});

/** Dilimde gösterilen: ayet, bilgi ya da ikisi. */
export function dilimGorunumu(d: AyetDilimi, icerik: GunlukIcerik, dil: DilKodu = aktifDil()): GununAyetiGorunumu {
  if (icerik === 'bilgi' || (icerik === 'sirayla' && d.sira % 2 !== 0)) return bilgiGorunumu(siradakiBilgi(d.sira, dil));
  // Sırayla'da ayete yalnız çift sıralar düşer: yarıya bölünür ki havuzun tamamı dolaşılsın.
  const g = gununAyetiGorunumu(icerik === 'sirayla' ? siradakiKayit(d.sira / 2, dil) : d.kayit, dil);
  if (icerik !== 'ikisi') return g;
  const { soru, cumle, kunye, kaynak } = siradakiBilgi(d.sira, dil);
  return { ...g, ek: { soru, cumle, kunye: kaynak ?? kunye } };
}

export function gununAyetiGorunumu(kayit: GununAyetiKaydi, dil: DilKodu = aktifDil()): GununAyetiGorunumu {
  return gorunumKur(kayit, dil, ayetMealiOku(kayit, dil), mealDiliMi(dil) ? ayetTemeli().kaynaklar.mealler[dil] : null);
}

/** Okuma ekranının künyesi: "İsrâ suresi, 30. ayet" ("17:30" saat sanılabilir); öteki dillerde "Quran 17:30". */
export function okumaKunyesi(ref: string, dil: DilKodu = aktifDil()): string {
  const m = sozluk(dil).gununAyeti;
  const [sure, ayet] = ref.split(':');
  return dil === 'tr' ? bicim(m.ekran.uzunKunye, { sure: sureAdiTr(Number(sure)), ref: ayet }) : bicim(m.ekran.uzunKunye, { sure: m.kuran, ref });
}

/** Duvar kâğıdı anının ayeti; o dilde meali yoksa yalnız Arapça. */
export function anAyetiGorunumu(an: DuvarAni, dil: DilKodu = aktifDil()): GununAyetiGorunumu {
  const t = ayetTemeli();
  const meal = mealDiliMi(dil) ? (mealHaritasi(dil)[`an:${an}`] ?? null) : null;
  return gorunumKur(t.anlar[an], dil, meal, meal !== null && mealDiliMi(dil) ? { baslik: t.kaynaklar.mealler[dil].baslik, surum: t.anSurumleri[dil] } : null);
}

function gorunumKur(kayit: GununAyetiKaydi, dil: DilKodu, meal: string | null, kunye: { baslik: string; surum: string } | null): GununAyetiGorunumu {
  const m = sozluk(dil).gununAyeti;
  // QuranEnc mealleri ve yayımcı başlığı Kiril olabilir (uz, kk): dilin gösterilen yazısına çevrilir (`core/dil/yazi`).
  const yayimci = kunye ? { yayimci: yaziyaCevir(kunye.baslik, dil), surum: kunye.surum } : null;
  return {
    ref: kayit.ref,
    ar: kayit.ar,
    meal: meal === null ? null : yaziyaCevir(meal, dil),
    kisaKunye: bicim(m.kisaKunye, { sure: dil === 'tr' ? sureAdiTr(kayit.sure) : m.kuran, ref: kayit.ref }),
    mealKaynagi: yayimci ? bicim(m.mealKaynagi, yayimci) : null,
    tamKunye: yayimci ? bicim(m.sayfaKunye, { ref: kayit.ref, ...yayimci }) : `${kayit.ref} · ${m.arapcaKaynagi}`,
    mealSurumu: yayimci ? yayimci.surum : null,
  };
}

/** Yerel takvim günü "YYYY-MM-DD" (UTC'ye kaymaz). */
export function isoGun(t: Date): string {
  const a = String(t.getMonth() + 1).padStart(2, '0');
  const g = String(t.getDate()).padStart(2, '0');
  return `${t.getFullYear()}-${a}-${g}`;
}

/** Takvim gününün başlangıç anı: o günün imsakı, yoksa yerel 05:00. */
function gunBaslangici(gun: Date, imsak: ImsakKaynagi): Date {
  let deger: Date | null = null;
  try {
    deger = imsak(gun);
  } catch {
    deger = null;
  }
  if (deger && !Number.isNaN(deger.getTime()) && isoGun(deger) === isoGun(gun)) return deger;
  return new Date(gun.getFullYear(), gun.getMonth(), gun.getDate(), YEDEK_SINIR_SAATI, 0, 0, 0);
}

/** `simdi` anında süren namaz gününün takvim tarihi. */
export function aktifNamazGunu(simdi: Date, imsak: ImsakKaynagi): Date {
  const bugun = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate());
  if (simdi.getTime() >= gunBaslangici(bugun, imsak).getTime()) return bugun;
  return new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() - 1);
}

/** Ayetin değişme sıklığı: günde bir (imsakta), her vakit girince ya da N saatte bir (saat başında). */
export type AyetSikligi = 'gun' | 'vakit' | 1 | 2 | 3 | 4 | 6 | 8 | 12;
/** Saatler 24'ün bölenidir: değişim her gün aynı saat başlarına denk gelir. */
export const AYET_SIKLIKLARI: readonly AyetSikligi[] = ['gun', 'vakit', 1, 2, 3, 4, 6, 8, 12];

export const ayetSikligiNormalize = (ham: unknown): AyetSikligi =>
  AYET_SIKLIKLARI.includes(ham as AyetSikligi) ? (ham as AyetSikligi) : 'gun';

/** Günün beş vaktinin başlangıcı (imsak, öğle, ikindi, akşam, yatsı); konum yoksa `null`. */
export type VakitBaslangiciKaynagi = (tarih: Date) => readonly Date[] | null;

export interface AyetDilimi {
  /** Namaz günü (YYYY-MM-DD). */
  gun: string;
  /** Ayetin gösterilmeye başladığı an, epoch ms. */
  baslangicMs: number;
  /** Kaçıncı değişim; aynı sıradaki dilimler aynı içeriği gösterir. */
  sira: number;
  kayit: GununAyetiKaydi;
  /** Dilim bir vakitle başlıyorsa vaktin sırası (0 imsak, 1 öğle … 4 yatsı); saat başıyla başlıyorsa yok. */
  vakit?: number;
}

const gunEkle = (gun: Date, n: number): Date => new Date(gun.getFullYear(), gun.getMonth(), gun.getDate() + n);

/**
 * Bir namaz gününün dilimleri; ilki her zaman o günün imsakıdır. Saat sıklığında imsak ayeti
 * DEĞİŞTİRMEZ (saat başı değiştirir), yalnız kaydın gününü ve vakitlerini yeniler: vakte uyan gök
 * kaydın kendi gününün vakitleriyle çizilir. Vakitler bilinmiyorsa gün tek dilimdir.
 */
export const gununDilimleri = (gun: Date, imsak: ImsakKaynagi, siklik: AyetSikligi, vakitler: VakitBaslangiciKaynagi, dil: DilKodu): AyetDilimi[] =>
  gununSiralari(gun, imsak, siklik, vakitler).map((d) => ({ ...d, kayit: siradakiKayit(d.sira, dil) }));

/** Şu anki değişimin sırası; ayet havuzunu açmaz (ana sayfa açılışında ucuz). */
export function suankiSira(simdi: Date, imsak: ImsakKaynagi, siklik: AyetSikligi, vakitler: VakitBaslangiciKaynagi): number {
  const siralar = gununSiralari(aktifNamazGunu(simdi, imsak), imsak, siklik, vakitler);
  return (siralar.filter((d) => d.baslangicMs <= simdi.getTime()).pop() ?? siralar[0]).sira;
}

function gununSiralari(gun: Date, imsak: ImsakKaynagi, siklik: AyetSikligi, vakitler: VakitBaslangiciKaynagi): Omit<AyetDilimi, 'kayit'>[] {
  const gunMetni = isoGun(gun);
  const bas = gunBaslangici(gun, imsak).getTime();
  if (typeof siklik === 'number') {
    const son = gunBaslangici(gunEkle(gun, 1), imsak).getTime();
    const anlar = [bas];
    for (let saat = 0; saat < 48; saat += siklik) {
      const t = new Date(gun.getFullYear(), gun.getMonth(), gun.getDate(), saat).getTime();
      // Yaz saatine geçişte olmayan saat bir sonrakiyle aynı ana düşer.
      if (t > anlar[anlar.length - 1] && t < son) anlar.push(t);
    }
    return anlar.map((ms) => {
      const t = new Date(ms);
      const sira = gunNumarasi(isoGun(t)) * (24 / siklik) + Math.floor(t.getHours() / siklik);
      return { gun: gunMetni, baslangicMs: ms, sira };
    });
  }
  const v = siklik === 'vakit' ? vakitler(gun) : null;
  if (!v) return [{ gun: gunMetni, baslangicMs: bas, sira: gunNumarasi(gunMetni), vakit: 0 }];
  const dilimler: Omit<AyetDilimi, 'kayit'>[] = [];
  v.forEach((t, i) => {
    const ms = i === 0 ? bas : t.getTime();
    // Uç enlemde hesaplanamayan ya da sırası bozulan vakit atlanır.
    if (i > 0 && !(ms > dilimler[dilimler.length - 1].baslangicMs)) return;
    const sira = gunNumarasi(gunMetni) * v.length + i;
    dilimler.push({ gun: gunMetni, baslangicMs: ms, sira, vakit: i });
  });
  return dilimler;
}

/** Şu an gösterilen ayetin dilimi ve ondan önce gösterilen `onceki` ayet (yeniden eskiye). */
export function sonDilimler(
  simdi: Date,
  imsak: ImsakKaynagi,
  siklik: AyetSikligi,
  vakitler: VakitBaslangiciKaynagi,
  onceki: number,
  dil: DilKodu = aktifDil()
): AyetDilimi[] {
  const sonuc: AyetDilimi[] = [];
  let gun = aktifNamazGunu(simdi, imsak);
  while (sonuc.length <= onceki) {
    const dilimler = gununDilimleri(gun, imsak, siklik, vakitler, dil).filter((d) => d.baslangicMs <= simdi.getTime());
    for (const d of dilimler.reverse()) {
      const son = sonuc[sonuc.length - 1];
      // İmsakta süren ayet tek satırdır; şu anki dilim kendi gününü korur, eskiler ilk göründüğü anı.
      if (son && son.sira === d.sira) {
        if (sonuc.length > 1) sonuc[sonuc.length - 1] = d;
      } else sonuc.push(d);
    }
    gun = gunEkle(gun, -1);
  }
  return sonuc.slice(0, onceki + 1);
}

/** Şimdikinden sonra gelecek ilk FARKLI ayetin dilimi (yalnız imsakta süren ayet sayılmaz). */
export function siradakiDilim(
  simdi: Date,
  imsak: ImsakKaynagi,
  siklik: AyetSikligi,
  vakitler: VakitBaslangiciKaynagi,
  dil: DilKodu = aktifDil()
): AyetDilimi | null {
  const suanki = sonDilimler(simdi, imsak, siklik, vakitler, 0, dil)[0];
  const gun = aktifNamazGunu(simdi, imsak);
  for (let n = 0; n < 3; n++) {
    const d = gununDilimleri(gunEkle(gun, n), imsak, siklik, vakitler, dil).find(
      (x) => x.baslangicMs > simdi.getTime() && x.sira !== suanki.sira
    );
    if (d) return d;
  }
  return null;
}

export interface GununAyetiPlanKaydi extends GununAyetiGorunumu {
  /** Namaz günü (YYYY-MM-DD). */
  gun: string;
  /** Bu kaydın gösterilmeye başladığı an (günlük sıklıkta o günün imsakı), epoch ms. */
  baslangicMs: number;
  /** Widget'ların içeriği seçime BAKMAZ (tür belirler): bilgi ve ikili widget'ın sorusu. */
  kutuSoru: string;
  /** Ayet widget'ının ayeti; yalnız kaydın kendisi bu ayet değilse (seçim "Bilgi" ya da "Sırayla"). */
  kutuAyet?: Pick<GununAyetiGorunumu, 'ref' | 'ar' | 'meal' | 'kisaKunye' | 'mealKaynagi'>;
}

/** Kaydın ayeti, bilginin yerine geçtiği ya da "Sırayla"nın başka ayet verdiği dilimde widget'lar için. */
function kutuIcerigi(d: AyetDilimi, g: GununAyetiGorunumu, dil: DilKodu): Pick<GununAyetiPlanKaydi, 'kutuSoru' | 'kutuAyet'> {
  const kutuSoru = siradakiBilgi(d.sira, dil).soru;
  if (!g.soru && g.ref === d.kayit.ref) return { kutuSoru };
  const { ref, ar, meal, kisaKunye, mealKaynagi } = gununAyetiGorunumu(d.kayit, dil);
  return { kutuSoru, kutuAyet: { ref, ar, meal, kisaKunye, mealKaynagi } };
}

/**
 * Süren namaz gününden başlayarak `gunSayisi` günlük plan. Native yüzeyler `baslangicMs <= şimdi`
 * olan SON kaydı çizer; uygulama açılmasa da plan biterken arka plan görevi yeniler. Plan hep tam
 * günlerden kurulur: gün içinde yeniden yazılan yük aynı kalır, native'e boşuna gidilmez.
 */
export function gununAyetiPlani(
  simdi: Date,
  imsak: ImsakKaynagi,
  gunSayisi = 14,
  dil: DilKodu = aktifDil(),
  siklik: AyetSikligi = 'gun',
  vakitler: VakitBaslangiciKaynagi = () => null,
  icerik: GunlukIcerik = 'ayet'
): GununAyetiPlanKaydi[] {
  const ilk = aktifNamazGunu(simdi, imsak);
  return Array.from({ length: gunSayisi }, (_, i) => gununDilimleri(gunEkle(ilk, i), imsak, siklik, vakitler, dil))
    .flat()
    .map((d) => {
      const g = dilimGorunumu(d, icerik, dil);
      return { gun: d.gun, baslangicMs: d.baslangicMs, ...g, ...kutuIcerigi(d, g, dil) };
    });
}
