/**
 * Hangi namaz nasıl kılınır: her namazın bölümleri ve bölümün baştan sona adımları (Diyanet ilmihali, Hanefî).
 * Saf veri üretir; metin anahtarları sözlüktedir (`rehber.sayfa`), hareket parçaları figür verisindedir (`scripts/rehber`).
 * Bir adım = figürün bir hareketi ya da bir hareketsiz okuyuş; kişi yalnız "sonraki" diyerek selama kadar gider.
 */
import { KISA_SURELER, type OkumaId, type SureId } from './okumalar';

export type VakitNamazi = 'sabah' | 'ogle' | 'ikindi' | 'aksam' | 'yatsi';
export type NafileId = 'teheccud' | 'kusluk' | 'evvabin' | 'mescid' | 'abdest' | 'yolculuk' | 'istihare' | 'hacet' | 'tovbe' | 'kusuf' | 'tesbih';
export type NamazId = VakitNamazi | 'vitir' | 'cuma' | 'teravih' | 'bayram' | 'cenaze' | NafileId | 'tesbihat';
export type BolumId = 'sunnet' | 'ilkSunnet' | 'farz' | 'sonSunnet' | 'vitir' | 'hutbe' | 'namaz' | 'dua' | 'tesbihat';

/** Figürün hâli: kamerayı, yön işaretlerini, el/ayak/bakış cümlelerini ve şeritteki resmi belirler. */
export type Durus =
  | 'niyet' | 'tekbir' | 'kiyam' | 'ruku' | 'kavme' | 'secde' | 'celse' | 'secde2' | 'kalkis' | 'kade' | 'sehadet'
  | 'selamSag' | 'selamSol' | 'ayaktaSelamSag' | 'ayaktaSelamSol' | 'dua'; // prettier-ignore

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
export type Secenek = { imam?: boolean; sureler?: Partial<Record<string, SureId>>; cenaze?: 'erkek' | 'kadin' | 'oglan' | 'kiz' };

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
};
export const VAKITLER: VakitNamazi[] = ['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi'];
export const NAFILELER: NafileId[] = ['teheccud', 'kusluk', 'evvabin', 'mescid', 'abdest', 'yolculuk', 'istihare', 'hacet', 'tovbe', 'kusuf', 'tesbih'];

const TEKBIR: Okuma = { id: 'tekbir', gecis: true };
const dur = (rekat: number, durus: Durus, ad: string, oku: Okuma[], yap: string | null = null): Adim => ({ durus, rekat, klip: [], oku, ad, yap });
const say33 = (ad: OkumaId): Adim => dur(0, 'kade', ad, [{ id: ad, kez: 33 }], 'say');

function tesbihat(selamdanSonra: boolean): Adim[] {
  return [
    ...(selamdanSonra ? [dur(0, 'kade', 'entesselam', [{ id: 'entesselam' }], 'tesbihatBas')] : []),
    dur(0, 'kade', 'salavat', [{ id: 'salavat' }]),
    dur(0, 'kade', 'tesbihGiris', [{ id: 'tesbihGiris' }]),
    dur(0, 'kade', 'ayetelKursi', [{ id: 'euzuBesmele' }, { id: 'ayetelKursi' }]),
    say33('subhanallah'),
    say33('elhamdulillah'),
    say33('allahuekber'),
    dur(0, 'kade', 'tehlil', [{ id: 'tehlil' }]),
    { durus: 'dua', rekat: 0, klip: ['dua'], oku: [{ id: 'rabbenaAtina' }, { id: 'rabbenagfirli' }], yap: 'dua' },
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
  if (b.id === 'tesbihat') return tesbihat(!selamFarzda);
  if (b.id === 'hutbe') return [dur(0, 'kade', 'hutbe', namaz === 'bayram' ? [{ id: 'tesrik' }] : [], namaz === 'bayram' ? 'bayramHutbe' : 'hutbe')];
  if (b.id === 'dua') return [{ durus: 'dua', rekat: 0, klip: ['dua'], oku: [{ id: namaz === 'hacet' ? 'hacet' : 'istihare' }], ad: 'dua', yap: 'dua' }];
  if (namaz === 'cenaze') return cenaze(s);

  const uyan = b.imam === 'hep' || (b.imam === 'olur' && !!s.imam);
  const tesbih = namaz === 'tesbih', bayram = namaz === 'bayram';
  const a: Adim[] = [
    { durus: 'niyet', rekat: 1, klip: ['niyet'], oku: [] },
    { durus: 'tekbir', rekat: 1, klip: ['tekbir'], oku: [{ id: 'tekbir' }] },
  ];
  const ekTesbih = (rekat: number, kez: number) => tesbih && a.push(dur(rekat, 'kiyam', 'tesbihNamazi', [{ id: 'tesbihNamazi', kez }]));
  for (let r = 1; r <= b.rekat; r++) {
    const son = r === b.rekat, oturur = son || r === 2;
    const kiyam = (ad: string, oku: Okuma[], yap?: string | null) => a.push(dur(r, 'kiyam', ad, oku, yap));
    const zait = (n: number, klip: string[], bagla = false) =>
      a.push({ durus: 'tekbir', rekat: r, klip, oku: [TEKBIR], ad: 'zait' + n, yap: bagla ? 'zaitBagla' : 'zait' });

    // ayakta
    if (r === 1) a.push({ durus: 'kiyam', rekat: 1, klip: ['kiyam'], oku: [{ id: 'subhaneke' }], ad: 'subhaneke' });
    else if (b.nafile && r === 3) kiyam('subhaneke', [{ id: 'subhaneke' }]);
    if (bayram && r === 1) {
      zait(1, ['-kiyam', '-tekbir']);
      zait(2, ['tekbir', '-tekbir']);
      zait(3, ['tekbir', 'kiyam'], true);
    }
    ekTesbih(r, 15);
    if (uyan) kiyam('dinle', r <= (b.sesli ?? 0) ? [{ id: 'amin' }] : [], r <= (b.sesli ?? 0) ? 'dinle' : 'sus');
    else {
      const euzu = r === 1 || (b.nafile && r === 3);
      if (euzu) kiyam('euzuBesmele', [{ id: 'euzuBesmele' }]);
      kiyam('fatiha', [{ id: 'fatiha', ...(euzu ? { bastan: 1 } : {}) }, { id: 'amin' }]);
      // farzın üçüncü ve dördüncü rekâtında yalnız Fâtiha okunur
      if (namaz === 'hacet') {
        if (r === 1) kiyam('ayetelKursi', [{ id: 'ayetelKursi', kez: 3 }]);
        else for (const id of ['ihlas', 'felak', 'nas'] as const) kiyam(id, [{ id }]);
      } else if (b.id !== 'farz' || r <= 2) {
        const id = s.sureler?.[`${namaz}-${sira}-${r}`] ?? b.sureler[r - 1] ?? KISA_SURELER[KISA_SURELER.length - 1];
        a.push({ ...dur(r, 'kiyam', id, [{ id }]), yap: 'sure' });
      }
    }
    ekTesbih(r, 10);
    if (b.id === 'vitir' && r === 3) {
      a.push({ durus: 'tekbir', rekat: r, klip: ['-kiyam', 'kiyam'], oku: [TEKBIR], ad: 'kunutTekbir', yap: 'kunutTekbir' });
      kiyam('kunut1', [{ id: 'kunut1' }]);
      kiyam('kunut2', [{ id: 'kunut2' }]);
    }
    if (bayram && r === 2) {
      zait(1, ['-kiyam', '-tekbir']);
      zait(2, ['tekbir', '-tekbir']);
      zait(3, ['tekbir', '-tekbir']);
    }

    // eğilme ve secdeler: oturuşla biten rekâtın hareket kaydı ayrıdır (`_2`)
    const k = oturur ? '_2' : '', on: Okuma[] = tesbih ? [{ id: 'tesbihNamazi', kez: 10 }] : [];
    a.push(
      { durus: 'ruku', rekat: r, klip: [bayram && r === 2 ? '-kavme_2' : 'ruku' + k], oku: [TEKBIR, { id: 'ruku', kez: 3 }, ...on] },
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
    if (!son) a.push({ durus: 'kalkis', rekat: r + 1, klip: [oturur ? 'kalkis3' : 'kalkis'], oku: [TEKBIR] });
  }
  a.push(
    { durus: 'selamSag', rekat: b.rekat, klip: ['selam_sag'], oku: [{ id: 'selam' }] },
    { durus: 'selamSol', rekat: b.rekat, klip: ['selam_sol'], oku: [{ id: 'selam' }] }
  );
  if (b.id === 'farz' && selamFarzda) a.push(dur(0, 'kade', 'entesselam', [{ id: 'entesselam' }], 'tesbihatBas'));
  return a;
}
