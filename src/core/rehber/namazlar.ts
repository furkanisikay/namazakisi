/**
 * Hangi namaz nasıl kılınır: her namazın bölümleri ve bölümün baştan sona adımları (Diyanet ilmihali, Hanefî).
 * Saf veri üretir; metin anahtarları sözlüktedir (`rehber.sayfa`), hareket parçaları figür verisindedir (`scripts/rehber`).
 * Bir adım = figürün bir hareketi ya da bir hareketsiz okuyuş; kişi yalnız "sonraki" diyerek selama kadar gider.
 */
import { KISA_SURELER, type OkumaId, type SureId } from './okumalar';

export type VakitNamazi = 'sabah' | 'ogle' | 'ikindi' | 'aksam' | 'yatsi';
export type NafileId = 'teheccud' | 'kusluk' | 'evvabin' | 'mescid' | 'abdest' | 'yolculuk' | 'istihare' | 'hacet' | 'tovbe' | 'kusuf' | 'tesbih';
export type NamazId = VakitNamazi | 'vitir' | 'cuma' | 'teravih' | 'bayram' | 'cenaze' | NafileId | 'tesbihat' | 'tesrik' | 'sehiv' | 'tilavet';
export type TesbihatTuru = 'normal' | 'kucuk' | 'buyuk';
export type BolumId = 'sunnet' | 'ilkSunnet' | 'farz' | 'sonSunnet' | 'vitir' | 'hutbe' | 'namaz' | 'dua' | 'tesbihat';

/** Figürün hâli: kamerayı, yön işaretlerini, el/ayak/bakış cümlelerini ve şeritteki resmi belirler. */
export type Durus =
  | 'niyet' | 'tekbir' | 'kiyam' | 'ruku' | 'kavme' | 'secde' | 'celse' | 'secde2' | 'kalkis' | 'kade' | 'sehadet'
  | 'selamSag' | 'selamSol' | 'ayaktaSelamSag' | 'ayaktaSelamSol' | 'dua' | 'tesbih' | 'tane'; // prettier-ignore

/** `gecis`: hareket sürerken söylenir. `kez`: kaç kere. `bastan`: kaçıncı satırdan başlanır (eûzü besmele ayrı okunduysa). */
export type Okuma = { id: OkumaId; gecis?: true; kez?: number; bastan?: number };
export type Adim = {
  durus: Durus;
  rekat: number;
  /** Hareket parçaları: figür verisindeki işaret adı, `-` öneki tersten oynatır. Boşsa figür olduğu yerde kalır. */
  klip: string[];
  oku: Okuma[];
  /** Sözlükteki `ad` ya da `okuma` başlığı; yoksa duruşun adı. */
  ad?: string;
  /** Sözlükteki `yap` cümlesi; `null` = söylenecek yeni bir iş yok. */
  yap?: string | null;
  /** Ne kadar sesli: kendi duyacağı kadar, isterse sesli, ya da imam okuyor. Yoksa sözü edilmez (tesbihat, hutbe). */
  ses?: 'gizli' | 'serbest' | 'dinle';
  /** Cemaate sonradan katılanın rekâtı: imamla ya da kendi başına kaçıncısı. */
  etiket?: { kim: 'imam' | 'kendi'; n: number };
};
export type Bolum = {
  id: BolumId;
  rekat: number;
  /** `hep`: yalnız cemaatle; `olur`: iki türlü de kılınır. */
  imam?: 'hep' | 'olur';
  /** İmam bu rekâta kadar sesli okur ("âmîn" duyulunca denir). */
  sesli?: number;
  /** Dört rekâtlı gayrimüekked sünnet ve nafile: ilk oturuşta salavat, üçüncü rekâtta Sübhâneke okunur. */
  nafile?: true;
  /** Aynı bölüm kaç kere kılınır (teravih). */
  yinele?: number;
  /** İki rekâttan çok kılınabilen nafilelerde ilmihalin verdiği sayılar. */
  aralik?: string;
  sureler: SureId[];
};
export type Secenek = {
  imam?: boolean;
  /** Cemaate sonradan katılan: imamın kaçıncı rekâtında yetişti. Rekât sayısının bir fazlası: son rükûdan sonra. */
  yetisme?: number;
  sureler?: Partial<Record<string, SureId>>;
  cenaze?: 'erkek' | 'kadin' | 'oglan' | 'kiz';
  tesbihat?: TesbihatTuru;
  /** 33'lük zikir neyle sayılır; yoksa tesbihle. Az sayılanlar hep parmakla sayılır. */
  sayma?: 'tesbih' | 'parmak';
  /** Büyük tesbihat vakte göre değişir; tesbihat tek başına açıldıysa hangi vaktinki. */
  vakit?: VakitNamazi;
  /** Teşrik günü: farzın selamından hemen sonra tekbir getirilir (`core/ozelGun/tesrik.ts`). */
  tesrik?: boolean;
};

// Varsayılan sûreler mushaf sırasıyla; kişi değiştirebilir
const IKI: SureId[] = ['kevser', 'ihlas'];
const DORT: SureId[] = ['kevser', 'ihlas', 'felak', 'nas'];
const FARZ4: Bolum = { id: 'farz', rekat: 4, imam: 'olur', sureler: IKI };
const SON2: Bolum = { id: 'sonSunnet', rekat: 2, sureler: IKI };
const VITIR: Bolum = { id: 'vitir', rekat: 3, imam: 'olur', sesli: 3, sureler: ['kevser', 'kafirun', 'ihlas'] };
const TESBIHAT: Bolum = { id: 'tesbihat', rekat: 0, sureler: [] };
const HUTBE: Bolum = { id: 'hutbe', rekat: 0, sureler: [] };
const nafile = (rekat: number, ek: Partial<Bolum> = {}): Bolum[] => [{ id: 'namaz', rekat, nafile: true, sureler: rekat === 2 ? IKI : DORT, ...ek }];

export const NAMAZLAR: Record<NamazId, Bolum[]> = {
  sabah: [{ id: 'sunnet', rekat: 2, sureler: ['kafirun', 'ihlas'] }, { ...FARZ4, rekat: 2, sesli: 2 }, TESBIHAT],
  ogle: [{ id: 'ilkSunnet', rekat: 4, sureler: DORT }, FARZ4, SON2, TESBIHAT],
  ikindi: [{ id: 'sunnet', rekat: 4, nafile: true, sureler: DORT }, FARZ4, TESBIHAT],
  aksam: [{ ...FARZ4, rekat: 3, sesli: 2 }, { ...SON2, id: 'sunnet' }, TESBIHAT],
  yatsi: [{ id: 'ilkSunnet', rekat: 4, nafile: true, sureler: DORT }, { ...FARZ4, sesli: 2 }, SON2, VITIR, TESBIHAT],
  vitir: [VITIR],
  cuma: [{ id: 'ilkSunnet', rekat: 4, sureler: DORT }, HUTBE, { id: 'farz', rekat: 2, imam: 'hep', sesli: 2, sureler: IKI }, { id: 'sonSunnet', rekat: 4, sureler: DORT }, TESBIHAT],
  teravih: [{ id: 'namaz', rekat: 2, imam: 'olur', sesli: 2, yinele: 10, nafile: true, sureler: IKI }, VITIR],
  bayram: [{ id: 'namaz', rekat: 2, imam: 'hep', sesli: 2, sureler: IKI }, HUTBE],
  cenaze: [{ id: 'namaz', rekat: 0, imam: 'hep', sureler: [] }],
  teheccud: nafile(2, { aralik: '2-8' }),
  kusluk: nafile(2, { aralik: '2-12' }),
  evvabin: nafile(2, { yinele: 3 }),
  mescid: nafile(2),
  abdest: nafile(2),
  yolculuk: nafile(2),
  istihare: [...nafile(2), { id: 'dua', rekat: 0, sureler: [] }],
  hacet: [...nafile(4, { sureler: [] }), { id: 'dua', rekat: 0, sureler: [] }],
  tovbe: nafile(2),
  kusuf: nafile(2, { imam: 'olur', sesli: 2 }),
  tesbih: nafile(4),
  tesbihat: [TESBIHAT],
  tesrik: [{ id: 'namaz', rekat: 0, sureler: [] }],
  sehiv: [{ id: 'namaz', rekat: 0, sureler: [] }],
  tilavet: [{ id: 'namaz', rekat: 0, sureler: [] }],
};
export const VAKITLER: VakitNamazi[] = ['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi'];
export const NAFILELER: NafileId[] = ['teheccud', 'kusluk', 'evvabin', 'mescid', 'abdest', 'yolculuk', 'istihare', 'hacet', 'tovbe', 'kusuf', 'tesbih'];

/** Gece nafileleri tek başına da sesli okunabilir; gündüz kılınanlar gizli okunur. */
const GECE: NamazId[] = ['aksam', 'yatsi', 'vitir', 'teravih', 'teheccud', 'evvabin'];
/** Tilavet secdesi gereken on dört âyet: [sûre no, âyet, Türkçe adı, Arapça adı]. */
export const SECDE_AYETLERI: readonly (readonly [number, number, string, string])[] = [
  [7, 206, 'A‘râf', 'اَلْأَعْرَافُ'], [13, 15, 'Ra‘d', 'اَلرَّعْدُ'], [16, 49, 'Nahl', 'اَلنَّحْلُ'], [17, 107, 'İsrâ', 'اَلْإِسْرَاءُ'], [19, 58, 'Meryem', 'مَرْيَمُ'], // dil-haric: sûrenin okunuşu
  [22, 18, 'Hac', 'اَلْحَجُّ'], [25, 60, 'Furkân', 'اَلْفُرْقَانُ'], [27, 25, 'Neml', 'اَلنَّمْلُ'], [32, 15, 'Secde', 'اَلسَّجْدَةُ'], [38, 24, 'Sâd', 'ص'], // dil-haric: sûrenin okunuşu
  [41, 37, 'Fussilet', 'فُصِّلَتْ'], [53, 62, 'Necm', 'اَلنَّجْمُ'], [84, 21, 'İnşikâk', 'اَلْإِنْشِقَاقُ'], [96, 19, 'Alak', 'اَلْعَلَقُ'], // dil-haric: sûrenin okunuşu
]; // prettier-ignore

/** Cemaate sonradan katılmanın anlatıldığı bölümde seçilebilecek anlar; öbür bölümlerde boş. */
export const yetismeler = (namaz: NamazId, b: Bolum): number[] =>
  b.id === 'farz' || namaz === 'bayram' || (namaz === 'teravih' && b.id === 'namaz')
    ? Array.from({ length: b.rekat }, (_, i) => i + 2)
    : [];

const TEKBIR: Okuma = { id: 'tekbir', gecis: true };
const dur = (rekat: number, durus: Durus, ad: string, oku: Okuma[], yap: string | null = null): Adim => ({ durus, rekat, klip: [], oku, ad, yap });
const oturarak = (ad: string, ...oku: Okuma[]): Adim => dur(0, 'kade', ad, oku);
/** İçinde sayılan zikir (`kez`) olan tesbihat adımı: figür sağ elinin parmaklarıyla sayar (`tesbih`) ya da tesbih çeker (`tane`). Namazın içinde ikisi de yoktur. */
const sayarak = (ad: string, oku: Okuma[], yap: string | null = null): Adim => ({ ...dur(0, 'tesbih', ad, oku, yap), klip: ['tesbih'] });
const say33 = (ad: OkumaId, oku: Okuma[] = [{ id: ad, kez: 33 }]): Adim => ({ ...sayarak(ad, oku, 'say'), durus: 'tane', klip: ['al'] });
const gizli = (a: Adim[]): Adim[] => a.map((x) => (x.oku.length && !x.ses ? { ...x, ses: 'gizli' } : x));
const TESRIK = dur(0, 'kade', 'tesrik', [{ id: 'tesrik' }], 'tesrik');

/** Farzın selamından hemen sonra okunanlar: son sünneti olan vakitte farzın sonunda, öbürlerinde tesbihatın başındadır. */
const selamdanSonra = (tur?: TesbihatTuru): Adim[] => [
  ...(tur === 'kucuk' || tur === 'buyuk' ? [sayarak('istigfar', [{ id: 'istigfar', kez: 3 }])] : []),
  oturarak('entesselam', { id: 'entesselam' }),
  ...(tur === 'kucuk' || tur === 'buyuk' ? [oturarak('munciye', { id: 'munciye' })] : []),
];

/** Kaynaklar ve üç türün farkı: docs/ajan/namaz-rehberi.md > Tesbihat. */
function tesbihat(ilk: boolean, tur: TesbihatTuru = 'normal', vakit: VakitNamazi = 'ogle'): Adim[] {
  const buyuk = tur === 'buyuk';
  const a = [
    ...(ilk ? selamdanSonra(tur) : []),
    ...(buyuk && (vakit === 'sabah' || vakit === 'aksam')
      ? [
          sayarak('tehlilUzun', [{ id: 'nukaddimu' }, { id: 'tehlilUzun', kez: 10 }, { id: 'masir' }]),
          sayarak('ecirna', [{ id: 'ecirna', kez: 7 }, { id: 'cennet' }]),
        ]
      : []),
    oturarak('salavat', { id: 'salavat' }),
    oturarak('tesbihGiris', { id: 'tesbihGiris' }),
    oturarak('ayetelKursi', { id: 'euzuBesmele' }, { id: 'ayetelKursi' }),
    say33('subhanallah'),
    say33('elhamdulillah'),
    say33('allahuekber'),
    oturarak('tehlil', { id: 'tehlil' }),
    { durus: 'dua', rekat: 0, klip: ['dua'], oku: [{ id: 'rabbenaAtina' }, { id: 'rabbenagfirli' }], yap: 'dua' } as Adim,
  ];
  if (tur !== 'normal') {
    a.push(say33('tevhid', [{ id: 'falem' }, { id: 'tevhid', kez: 33 }, { id: 'tevhidSon' }]));
  }
  if (buyuk) {
    const isimler: Okuma[] = vakit === 'sabah' || vakit === 'ikindi' ? [{ id: 'tercuman' }] : [{ id: 'ismiazam' }, { id: 'ismiazamDua' }];
    const asir = { sabah: 'hasr', ogle: 'fetih', ikindi: 'nebe', aksam: 'hasr', yatsi: 'amenerresulu' } as const;
    if (vakit === 'sabah') a.push(sayarak('melik', [{ id: 'melik', kez: 10 }]));
    a.push(
      sayarak('salavatAyeti', [{ id: 'salavatAyeti' }, { id: 'salavatSifa', kez: 3 }, { id: 'salavatSon' }, { id: 'elfu' }, { id: 'escar' }]),
      oturarak(isimler[0].id, ...isimler),
      oturarak(asir[vakit], { id: 'euzuBesmele' }, { id: asir[vakit] })
    );
  }
  return a.map((x, i) => (i ? x : { ...x, yap: 'tesbihatBas' }));
}

/** Sehiv secdesi: son oturuşta Tahiyyât'tan sonra selam, iki secde, yeniden oturuş ve selam. */
const sehiv = (): Adim[] => [
  { durus: 'kade', rekat: 0, klip: [], oku: [{ id: 'tahiyyat' }], yap: 'sehivBas' },
  { durus: 'sehadet', rekat: 0, klip: ['sehadet'], oku: [{ id: 'sehadet' }] },
  { durus: 'selamSag', rekat: 0, klip: ['selam_sag'], oku: [{ id: 'selam' }], yap: 'sehivSelam' },
  { durus: 'selamSol', rekat: 0, klip: ['selam_sol'], oku: [{ id: 'selam' }] },
  { durus: 'secde', rekat: 0, klip: ['secde2_2'], oku: [TEKBIR, { id: 'secde', kez: 3 }], yap: 'sehivSecde' },
  { durus: 'celse', rekat: 0, klip: ['celse_2'], oku: [TEKBIR] },
  { durus: 'secde2', rekat: 0, klip: ['secde2_2'], oku: [TEKBIR, { id: 'secde', kez: 3 }] },
  { durus: 'kade', rekat: 0, klip: ['kade'], oku: [TEKBIR, { id: 'tahiyyat' }], yap: 'sehivOturus' },
  { durus: 'sehadet', rekat: 0, klip: ['sehadet'], oku: [{ id: 'sehadet' }] },
  oturarak('salli', { id: 'salli' }),
  oturarak('barik', { id: 'barik' }),
  oturarak('rabbena', { id: 'rabbenaAtina' }, { id: 'rabbenagfirli' }),
  { durus: 'selamSag', rekat: 0, klip: ['selam_sag'], oku: [{ id: 'selam' }] },
  { durus: 'selamSol', rekat: 0, klip: ['selam_sol'], oku: [{ id: 'selam' }] },
];

/** Tilavet secdesi: ayakta, el kaldırmadan tekbirle secdeye varılır, tekbirle kalkılır; oturuş ve selam yoktur. */
const tilavet = (): Adim[] => [
  { durus: 'niyet', rekat: 0, klip: ['niyet'], oku: [], yap: 'tilavetBas' },
  { durus: 'secde', rekat: 0, klip: ['secde'], oku: [TEKBIR, { id: 'secde', kez: 3 }], ad: 'tekSecde', yap: 'tilavetSecde' },
  { durus: 'kavme', rekat: 0, klip: ['dogrul', 'sal'], oku: [TEKBIR, { id: 'gufraneke' }], ad: 'ayagaKalkis', yap: 'tilavetSon' },
];

type Rekat = {
  /** Kişinin kıldığı sıra. */
  no: number;
  etiket?: Adim['etiket'];
  uyan: boolean;
  /** İmam bu rekâtı duyularak mı okuyor; tek başına ise sesli okuyabilir mi. */
  sesli: boolean;
  subhaneke: boolean;
  euzu: boolean;
  /** Fâtiha'dan sonraki sûrenin sırası; 0: yalnız Fâtiha. */
  sure: number;
  oturur: boolean;
  son: boolean;
  /** Bayramın ek tekbirleri okumadan önce mi, sonra mı. */
  zait: 'once' | 'sonra';
};
/** Hangi rekât kiminle, ne okunarak kılınır. Sonradan katılan önce imamla kalanı, sonra kaçırdıklarını baştan sona kılar. */
function rekatlar(namaz: NamazId, b: Bolum, s: Secenek): Rekat[] {
  const R = b.rekat, uyan = b.imam === 'hep' || (b.imam === 'olur' && !!s.imam);
  const sesli = (r: number) => r <= (b.sesli ?? 0), sureli = (r: number) => (b.id !== 'farz' || r <= 2 ? r : 0);
  const serbest = (r: number) => namaz !== 'kusuf' && (b.sesli ? sesli(r) : GECE.includes(namaz) && b.id !== 'farz');
  const n = s.yetisme && yetismeler(namaz, b).includes(s.yetisme) ? s.yetisme : 0;
  if (!n)
    return Array.from({ length: R }, (_, i) => {
      const r = i + 1, bas = r === 1 || (!!b.nafile && r === 3);
      return { no: r, uyan, sesli: uyan ? sesli(r) : serbest(r), subhaneke: bas, euzu: bas, sure: sureli(r), oturur: r === 2 || r === R, son: r === R, zait: r === 1 ? 'once' : 'sonra' };
    });
  const imamla = R - n + 1;
  return [
    ...Array.from({ length: imamla }, (_, i): Rekat => {
      const r = n + i;
      return { no: i + 1, etiket: { kim: 'imam', n: r }, uyan: true, sesli: sesli(r), subhaneke: !i && !sesli(r), euzu: false, sure: 0, oturur: r === 2 || r === R, son: false, zait: 'sonra' };
    }),
    ...Array.from({ length: n - 1 }, (_, i): Rekat => {
      const j = i + 1, no = imamla + j;
      // ikinci rekâtta yetişen, tek kalan rekâtında bayram tekbirlerini okumadan sonra alır
      return { no, etiket: { kim: 'kendi', n: j }, uyan: false, sesli: serbest(j), subhaneke: !i, euzu: !i, sure: sureli(j), oturur: no === 2 || no === R, son: no === R, zait: j === 1 && imamla === 0 ? 'once' : 'sonra' };
    }),
  ];
}

function cenaze(s: Secenek): Adim[] {
  const dua = { erkek: 'cenazeErkek', kadin: 'cenazeKadin', oglan: 'cenazeOglan', kiz: 'cenazeKiz' } as const;
  const tekbir = (n: number): Adim => dur(0, 'kiyam', 'tekbir' + n, [{ id: 'tekbir' }], 'cenazeTekbir');
  return [
    { durus: 'niyet', rekat: 0, klip: ['niyet'], oku: [] },
    { durus: 'tekbir', rekat: 0, klip: ['tekbir'], oku: [{ id: 'tekbir' }], ad: 'tekbir1' },
    { durus: 'kiyam', rekat: 0, klip: ['kiyam'], oku: [{ id: 'subhanekeCenaze' }], ad: 'subhaneke' },
    tekbir(2),
    dur(0, 'kiyam', 'salli', [{ id: 'salli' }]),
    dur(0, 'kiyam', 'barik', [{ id: 'barik' }]),
    tekbir(3),
    dur(0, 'kiyam', 'cenazeDua', [{ id: dua[s.cenaze ?? 'erkek'] }], 'cenazeDua'),
    tekbir(4),
    { durus: 'ayaktaSelamSag', rekat: 0, klip: ['salma', 'aselam_sag'], oku: [{ id: 'selam' }], ad: 'selamSag', yap: 'ayaktaSelam' },
    { durus: 'ayaktaSelamSol', rekat: 0, klip: ['aselam_sol'], oku: [{ id: 'selam' }], ad: 'selamSol', yap: 'selamSol' },
  ];
}

/** Bölümün adımları. `sira`: bölümün namazdaki yeri. */
export function adimlariKur(namaz: NamazId, sira: number, s: Secenek = {}): Adim[] {
  const bolumler = NAMAZLAR[namaz], b = bolumler[sira];
  const farzSira = bolumler.findIndex((x) => x.id === 'farz');
  // son sünneti olan vakitlerde "Allâhümme ente's-selâm" farzdan hemen sonra, tesbihin gerisi sünnetten sonra okunur
  const selamFarzda = farzSira >= 0 && (bolumler[farzSira + 1]?.rekat ?? 0) > 0;
  if (b.id === 'tesbihat') {
    const a = tesbihat(!selamFarzda, s.tesbihat, VAKITLER.find((v) => v === namaz) ?? (namaz === 'cuma' ? 'ogle' : s.vakit));
    return s.sayma === 'parmak' ? a.map((x) => (x.durus === 'tane' ? { ...x, durus: 'tesbih', klip: ['tesbih'] } : x)) : a;
  }
  if (b.id === 'hutbe') return [dur(0, 'kade', 'hutbe', namaz === 'bayram' ? [{ id: 'tesrik' }] : [], namaz === 'bayram' ? 'bayramHutbe' : 'hutbe')];
  if (b.id === 'dua') return [{ durus: 'dua', rekat: 0, klip: ['dua'], oku: [{ id: namaz === 'hacet' ? 'hacet' : 'istihare' }], ad: 'dua', yap: 'dua' }];
  if (namaz === 'cenaze') return gizli(cenaze(s));
  if (namaz === 'tesrik') return [TESRIK];
  if (namaz === 'sehiv') return gizli(sehiv());
  if (namaz === 'tilavet') return gizli(tilavet());

  const tesbih = namaz === 'tesbih', bayram = namaz === 'bayram';
  const a: Adim[] = [
    { durus: 'niyet', rekat: 1, klip: ['niyet'], oku: [] },
    { durus: 'tekbir', rekat: 1, klip: ['tekbir'], oku: [{ id: 'tekbir' }] },
  ];
  const ekTesbih = (rekat: number, kez: number) => tesbih && a.push(dur(rekat, 'kiyam', 'tesbihNamazi', [{ id: 'tesbihNamazi', kez }]));
  const plan = rekatlar(namaz, b, s);
  if (plan[0].etiket) for (const x of a) Object.assign(x, plan[0].etiket.kim === 'imam' ? { etiket: plan[0].etiket } : { rekat: 0 });
  /** Sonradan katılan, imamla son oturuştan sonra selam vermeden kalkar. */
  const imamdanAyril = (r: number) => a.push({ durus: 'kalkis', rekat: r, klip: ['kalkis3'], oku: [TEKBIR], yap: 'imamSelam' });
  if (plan[0].etiket?.kim === 'kendi') {
    a.push(
      { durus: 'kade', rekat: 0, klip: ['kiyam', '-kalkis3'], oku: [TEKBIR, { id: 'tahiyyat' }], ad: 'imamlaOturus', yap: 'imamlaOturus' },
      { durus: 'sehadet', rekat: 0, klip: ['sehadet'], oku: [{ id: 'sehadet' }] }
    );
    imamdanAyril(1);
    a[a.length - 1].etiket = plan[0].etiket;
  }
  for (const [i, x] of plan.entries()) {
    const r = x.no, { son, oturur, uyan } = x, basta = a.length;
    const kiyam = (ad: string, oku: Okuma[], yap?: string | null, ses?: Adim['ses']) => a.push({ ...dur(r, 'kiyam', ad, oku, yap), ...(ses && { ses }) });
    const zait = (n: number, klip: string[], bagla = false) =>
      a.push({ durus: 'tekbir', rekat: r, klip, oku: [TEKBIR], ad: 'zait' + n, yap: bagla ? 'zaitBagla' : 'zait' });

    // ayakta
    const baglar = a.at(-1)?.durus === 'tekbir';
    if (x.subhaneke) a.push({ ...dur(r, 'kiyam', 'subhaneke', [{ id: 'subhaneke' }], baglar ? undefined : null), klip: baglar ? ['kiyam'] : [] });
    if (bayram && x.zait === 'once') {
      zait(1, ['-kiyam', '-tekbir']);
      zait(2, ['tekbir', '-tekbir']);
      zait(3, ['tekbir', 'kiyam'], true);
    }
    ekTesbih(r, 15);
    if (uyan) a.push({ ...dur(r, 'kiyam', 'dinle', x.sesli ? [{ id: 'amin' }] : [], x.sesli ? 'dinle' : 'sus'), klip: baglar && !x.subhaneke ? ['kiyam'] : [], ...(x.sesli && { ses: 'dinle' }) });
    else {
      const ses = x.sesli ? 'serbest' : 'gizli';
      if (x.euzu) kiyam('euzuBesmele', [{ id: 'euzuBesmele' }]);
      kiyam('fatiha', [{ id: 'fatiha', ...(x.euzu ? { bastan: 1 } : {}) }, { id: 'amin' }], null, ses);
      // farzın üçüncü ve dördüncü rekâtında yalnız Fâtiha okunur
      if (namaz === 'hacet') {
        if (x.sure === 1) kiyam('ayetelKursi', [{ id: 'ayetelKursi', kez: 3 }]);
        else for (const id of ['ihlas', 'felak', 'nas'] as const) kiyam(id, [{ id }]);
      } else if (x.sure) {
        const id = s.sureler?.[`${namaz}-${sira}-${x.sure}`] ?? b.sureler[x.sure - 1] ?? KISA_SURELER[KISA_SURELER.length - 1];
        kiyam(id, [{ id }], 'sure', ses);
      }
    }
    ekTesbih(r, 10);
    if (b.id === 'vitir' && r === 3) {
      a.push({ durus: 'tekbir', rekat: r, klip: ['-kiyam', 'kiyam'], oku: [TEKBIR], ad: 'kunutTekbir', yap: 'kunutTekbir' });
      kiyam('kunut1', [{ id: 'kunut1' }]);
      kiyam('kunut2', [{ id: 'kunut2' }]);
    }
    if (bayram && x.zait === 'sonra') {
      zait(1, ['-kiyam', '-tekbir']);
      zait(2, ['tekbir', '-tekbir']);
      zait(3, ['tekbir', '-tekbir']);
    }

    // eğilme ve secdeler: oturuşla biten rekâtın hareket kaydı ayrıdır (`_2`)
    const k = oturur ? '_2' : '', on: Okuma[] = tesbih ? [{ id: 'tesbihNamazi', kez: 10 }] : [];
    a.push(
      { durus: 'ruku', rekat: r, klip: [bayram && x.zait === 'sonra' ? '-kavme_2' : 'ruku' + k], oku: [TEKBIR, { id: 'ruku', kez: 3 }, ...on] },
      // imama uyan yalnız "Rabbenâ leke'l-hamd" der
      { durus: 'kavme', rekat: r, klip: ['kavme' + k], oku: [...(uyan ? [] : [{ id: 'semi', gecis: true } as Okuma]), { id: 'rabbena' }, ...on] },
      { durus: 'secde', rekat: r, klip: ['secde' + k], oku: [TEKBIR, { id: 'secde', kez: 3 }, ...on] },
      { durus: 'celse', rekat: r, klip: ['celse' + k], oku: [TEKBIR, ...on] },
      { durus: 'secde2', rekat: r, klip: ['secde2' + k], oku: [TEKBIR, { id: 'secde', kez: 3 }, ...on] }
    );
    if (oturur) {
      a.push(
        { durus: 'kade', rekat: r, klip: ['kade'], oku: [TEKBIR, { id: 'tahiyyat' }], ad: son ? 'kade' : 'ilkOturus' },
        { durus: 'sehadet', rekat: r, klip: ['sehadet'], oku: [{ id: 'sehadet' }] }
      );
      if (son || b.nafile) for (const id of ['salli', 'barik'] as const) a.push(dur(r, 'kade', id, [{ id }]));
      if (son) a.push(dur(r, 'kade', 'rabbena', [{ id: 'rabbenaAtina' }, { id: 'rabbenagfirli' }]));
    }
    if (x.etiket) for (let j = basta; j < a.length; j++) a[j].etiket = x.etiket;
    if (son) continue;
    if (x.etiket?.kim === 'imam' && plan[i + 1].etiket?.kim === 'kendi') imamdanAyril(r + 1);
    else a.push({ durus: 'kalkis', rekat: r + 1, klip: [oturur ? 'kalkis3' : 'kalkis'], oku: [TEKBIR] });
    if (x.etiket) a[a.length - 1].etiket = plan[i + 1].etiket;
  }
  a.push(
    { durus: 'selamSag', rekat: b.rekat, klip: ['selam_sag'], oku: [{ id: 'selam' }] },
    { durus: 'selamSol', rekat: b.rekat, klip: ['selam_sol'], oku: [{ id: 'selam' }] }
  );
  // sonradan katılan teşrik tekbirini imamla değil, kendi namazını bitirince söyler (Dürrü'l-muhtâr)
  const sonra = [...(s.tesrik && b.id === 'farz' ? [TESRIK] : []), ...(b.id === 'farz' && selamFarzda ? selamdanSonra(s.tesbihat) : [])];
  const ilkTesbih = sonra.findIndex((x) => x !== TESRIK);
  return [...gizli(a), ...sonra.map((x, i) => (i === ilkTesbih ? { ...x, yap: 'tesbihatBas' } : x))];
}
