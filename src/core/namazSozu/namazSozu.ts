/**
 * Namazda söylenen sözler ve anlam kapıları — SAF.
 *
 * Her gün tek söz: ana ekran, kutu ve gün sonu aynı sözü gösterir. Kayıt "hangi söz hangi gün görüldü"
 * kümesidir (`{ sozId: 'YYYY-MM-DD' }`), sayaç değil: cihazlar birleşince toplanır, gün kaçınca bir şey
 * silinmez. Kapı, bütün sözlerinin anlamı görülünce açılır.
 */
import { aktifDil, bicim, metin } from '../dil/aktifDil';
import { AN_TR, FATIHA_ANLAM_TR, SAHNE_TR } from '../data/fatihaKonusmasi';
import { ayetMeali } from '../icerik/nassDili';
import { ANLAM_PARCALARI, OKUMALAR, type Satir } from '../rehber/okumalar';
import { okunusSec } from '../rehber/okunus';
import { gunEkle } from '../utils/TarihYardimcisi';

export const KAPI_SIRASI = ['secde', 'ruku', 'fatiha', 'tahiyyat', 'salavat', 'dua', 'baslangic', 'selam'] as const;
export type KapiId = (typeof KAPI_SIRASI)[number];

export interface NamazSozu {
  id: string;
  kapi: KapiId;
  /** Namazdaki yeri ("Secdede"). */
  an: string;
  anlam: string;
  okunus: string;
  arapca: string;
  /** Ayet mealinin künyesi; dualarda yok. */
  kaynak?: string;
}

/** Görülen sözler: söz → ilk görüldüğü namaz günü. */
export type GorulenSozler = Readonly<Record<string, string>>;

type OkumaId = keyof typeof OKUMALAR;
type DurusId = keyof ReturnType<typeof metin>['rehber']['sayfa']['ad'];

const KAPILAR: Readonly<Record<Exclude<KapiId, 'fatiha'>, readonly [OkumaId, DurusId][]>> = {
  secde: [['secde', 'tekSecde']],
  ruku: [['ruku', 'ruku'], ['semi', 'kavme'], ['rabbena', 'kavme']],
  tahiyyat: [['tahiyyat', 'kade'], ['sehadet', 'kade']],
  salavat: [['salli', 'kade'], ['barik', 'kade']],
  dua: [['rabbenaAtina', 'kade']],
  baslangic: [['tekbir', 'tekbir'], ['subhaneke', 'kiyam'], ['euzuBesmele', 'kiyam']],
  selam: [['selam', 'selamSag']],
};

/** Fâtiha 2-7 (Tanzil, birebir; `assets/rehber/ayetler.bin` ile aynı metin). */
const FATIHA_AR = [
  'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ',
  'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
  'مَٰلِكِ يَوْمِ ٱلدِّينِ',
  'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
  'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ',
  'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ',
];

const okunus = (ar: string, tr: string) => okunusSec(aktifDil(), metin().rehber.sayfa.secim.anlam, ar, tr);

/** Kapı adı [Türkçe, Arapça]; öbür dillerde Arapçadan o dilin yazısıyla (rehberdeki okuma adlarının yolu). */
const okumaAdi = (tr: string, ar: string) => okunus(ar, tr) || ar;
const fatihaAdi = () => okumaAdi('Fâtiha', 'اَلْفَاتِحَةُ');

function duaSozu(kapi: KapiId, id: OkumaId, durus: DurusId): NamazSozu {
  const sayfa = metin().rehber.sayfa;
  const satirlar: readonly Satir[] = OKUMALAR[id];
  const parcalar = ANLAM_PARCALARI[id] ?? [id];
  return {
    id,
    kapi,
    an: (aktifDil() === 'tr' && AN_TR[id]) || sayfa.ad[durus],
    anlam: parcalar.map((p) => (sayfa.anlam as Readonly<Record<string, string>>)[p]).join(' '),
    okunus: satirlar.map((s) => okunus(s.ar ?? '', s.tr)).join(' '),
    arapca: satirlar.map((s) => s.ar).join(' '),
  };
}

function fatihaSozleri(): NamazSozu[] {
  const an = fatihaAdi();
  return FATIHA_AR.flatMap((arapca, i) => {
    const meal = aktifDil() === 'tr' ? { metin: FATIHA_ANLAM_TR[i], kaynak: undefined } : ayetMeali(`1:${i + 2}`);
    if (!meal) return [];
    return [{
      id: `fatiha${i + 2}`,
      kapi: 'fatiha' as const,
      an,
      anlam: meal.metin,
      okunus: okunus(arapca, OKUMALAR.fatiha[i + 1].tr),
      arapca,
      kaynak: meal.kaynak,
    }];
  });
}

/** Etkin dildeki sözler, kapı sırasıyla. Meali olmayan ayet o dilde yoktur (tahmin YOK). */
export function namazSozleri(): NamazSozu[] {
  return KAPI_SIRASI.flatMap((kapi) =>
    kapi === 'fatiha' ? fatihaSozleri() : KAPILAR[kapi].map(([id, durus]) => duaSozu(kapi, id, durus)),
  );
}

export function kapiAdi(kapi: KapiId): string {
  const ad = metin().rehber.sayfa.ad;
  switch (kapi) {
    case 'secde': return ad.tekSecde;
    case 'ruku': return ad.ruku;
    case 'dua': return ad.dua;
    case 'baslangic': return ad.tekbir;
    case 'fatiha': return fatihaAdi();
    case 'tahiyyat': return okumaAdi('Tahiyyat', 'اَلتَّحِيَّاتُ');
    case 'salavat': return okumaAdi('Salavat', 'اَلصَّلَوَاتُ');
    case 'selam': return okumaAdi('Selam', 'اَلسَّلَامُ');
  }
}

/** Günün sözü: o gün görülen; yoksa sıradaki görülmemiş; hepsi görüldüyse güne göre döner. */
export function gununSozu(sozler: readonly NamazSozu[], gorulen: GorulenSozler, gunIso: string): NamazSozu {
  const gunNo = Math.floor(Date.parse(`${gunIso}T00:00:00Z`) / 86_400_000);
  return (
    sozler.find((s) => gorulen[s.id] === gunIso) ??
    sozler.find((s) => !gorulen[s.id]) ??
    sozler[gunNo % sozler.length]
  );
}

export type KutuSozu = Pick<NamazSozu, 'an' | 'anlam'>;

/**
 * Kutunun sözleri: dünden başlayarak `gunSayisi` günün sözü. Uygulama açılmasa da kutuda söz değişsin
 * diye bugünden sonraki günler, önceki günün sözü görülmüş sayılarak seçilir.
 * shortcut: uygulama günlerce açılmazsa açılışta sıradaki söze dönülür, kutuda görülen kapıyı açmaz.
 */
export function kutuSozleri(
  gorulen: GorulenSozler,
  bugunIso: string,
  gunSayisi: number,
): Record<string, KutuSozu> {
  const sozler = namazSozleri();
  const sonuc: Record<string, KutuSozu> = {};
  let sayilan = gorulen;
  for (let i = -1; i < gunSayisi - 1; i++) {
    const gun = gunEkle(bugunIso, i);
    const soz = gununSozu(sozler, sayilan, gun);
    sonuc[gun] = { an: soz.an, anlam: soz.anlam };
    if (i >= 0) sayilan = { [soz.id]: gun, ...sayilan };
  }
  return sonuc;
}

export interface Kapi {
  id: KapiId;
  ad: string;
  sozler: NamazSozu[];
  gorulen: number;
  acik: boolean;
}

export function kapilariHesapla(sozler: readonly NamazSozu[], gorulen: GorulenSozler): Kapi[] {
  return KAPI_SIRASI.flatMap((id) => {
    const benim = sozler.filter((s) => s.kapi === id);
    if (benim.length === 0) return [];
    const n = benim.filter((s) => gorulen[s.id]).length;
    return [{ id, ad: kapiAdi(id), sozler: benim, gorulen: n, acik: n === benim.length }];
  });
}

/** Kapılar bölümünün adı (İlerleme) ve başlık düğmesinin okunan adı. */
export const sozlerBasligi = (): string =>
  aktifDil() === 'tr' ? SAHNE_TR.baslik : metin().rehber.sayfa.secim.anlam;

/** Gün kaçınca ana ekranın sahnesi: suçlama ve sayı yok, sıradaki vakit var. */
export function gunKactiMetni(vakitAdi: string): Pick<NamazSozu, 'an' | 'anlam' | 'okunus'> {
  const sirada = bicim(metin().rehber.sayfa.sirada, { bolum: vakitAdi });
  return aktifDil() === 'tr'
    ? { an: SAHNE_TR.dunEksik, anlam: SAHNE_TR.kapiAcik, okunus: sirada }
    : { an: metin().gununAyeti.sayfa.dun, anlam: sirada, okunus: '' };
}

/** Diskten ya da yedekten gelen kayıt: yalnız "söz: gün" çiftleri kalır. */
export function gorulenleriNormalize(ham: unknown): Record<string, string> {
  if (!ham || typeof ham !== 'object' || Array.isArray(ham)) return {};
  return Object.fromEntries(
    Object.entries(ham as Record<string, unknown>).filter(
      (c): c is [string, string] => /^[a-zA-Z0-9]{1,32}$/.test(c[0]) && typeof c[1] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c[1]),
    ),
  );
}
