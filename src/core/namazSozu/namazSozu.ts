/** Namazda söylenen sözler (kedili kutu) — SAF: her gün tek söz, namazdaki yeri ve anlamıyla. */
import { aktifDil, metin } from '../dil/aktifDil';
import { AN_TR, FATIHA_ANLAM_TR } from '../data/namazSozuTurkce';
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

/** Öbür dillerde Arapçadan o dilin yazısıyla (rehberdeki okuma adlarının yolu). */
const fatihaAdi = () => okunus('اَلْفَاتِحَةُ', 'Fâtiha') || 'اَلْفَاتِحَةُ';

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

export type KutuSozu = Pick<NamazSozu, 'an' | 'anlam'>;

/** Kedili kutunun sözleri: dünden başlayarak `gunSayisi` günün sözü, güne göre sırayla döner (kayıt tutulmaz). */
export function kutuSozleri(bugunIso: string, gunSayisi: number): Record<string, KutuSozu> {
  const sozler = namazSozleri();
  return Object.fromEntries(
    Array.from({ length: gunSayisi }, (_, i) => {
      const gun = gunEkle(bugunIso, i - 1);
      const { an, anlam } = sozler[Math.floor(Date.parse(`${gun}T00:00:00Z`) / 86_400_000) % sozler.length];
      return [gun, { an, anlam }];
    }),
  );
}
