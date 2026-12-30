/**
 * Duvar kâğıdı tasarım sözleşmesinin platformlar arası eşlik örneği (SAF, deterministik).
 * Üretici `scripts/icerik/duvar-tasarim-ornek-uret.js`; nöbetçi `__tests__/duvarTasarimi.test.ts`.
 * Kotlin ve Swift aynı girdilerle aynı `beklenen`i üretmek zorundadır.
 */
import {
  cisimKonumuSec,
  GOK_SAHNELERI,
  IZINLI_BANTLAR,
  okunurlukKarari,
  sonrakiGokSiniri,
  vaktinGogu,
  VARSAYILAN_MERKEZ,
  yaziYerlesimi,
  izinliBantlar,
  saatAlaniBul,
  saatAlaniNormalize,
  saatSolmasi,
  saateDegiyor,
  KILIT_DIS_SINIR,
  VARSAYILAN_SAAT_ALANI,
  type SaatAlani,
  DUVAR_GOKLERI,
  type DuvarEkrani,
  type DuvarPlatformu,
  type GunVakitleri,
} from './duvarTasarimi';
import { duvarAyariNormalize, type DuvarKagidiAyari } from './gununAyetiYuku';
import {
  AN_PERDESI,
  AN_RESMI,
  anResmi,
  anResmiYerlesimi,
  anSec,
  AN_SAATI,
  anBantlari,
  DAR_ADIMLAR,
  saatiUstte,
  DURUM_OLCULERI,
  DUVAR_ANLARI,
  durumYeri,
  konuUstu,
  konuUstuBantlar,
  konuyaDegiyor,
  NATIVE_DURUM_YOK,
  sonrakiAnSiniri,
  yerlesimAsamalari,
  type AnPenceresi,
  type NativeAnDurumu,
} from './duvarAnlari';
import {
  besKoseliYildiz,
  duvarRenkleri,
  fotoYerlesimi,
  KUCULTME_ADIMLARI,
  PERDE_GEOMETRISI,
  SUS_GEOMETRISI,
  susCarpani,
  YAZI_OLCULERI,
  YAZI_TASARIM_GENISLIGI,
  yaziYanPayiKesri,
} from './duvarCizimi';

/**
 * Çizim sayıları (`duvarCizimi.ts`, düzenleyicinin önizlemesi = sahip onaylı görünüm): Android
 * `DuvarCizim` ve Swift `DuvarCizim` sabitleri bunlarla BİREBİR aynı olmalı.
 */
function cizimOrnegi() {
  const ayar = (zemin: DuvarKagidiAyari['zemin'], paletRenk: string): DuvarKagidiAyari => duvarAyariNormalize({ zemin, paletRenk });
  const renkler = [
    { zemin: 'gece', paletRenk: '#2E7D32' },
    { zemin: 'kagit', paletRenk: '#2E7D32' },
    { zemin: 'palet', paletRenk: '#2E7D32' },
    { zemin: 'palet', paletRenk: '#808080' },
    { zemin: 'palet', paletRenk: '#FFEB3B' },
    { zemin: 'palet', paletRenk: '#000000' },
    { zemin: 'palet', paletRenk: '#1565C0' },
    { zemin: 'palet', paletRenk: '#E91E63' },
    { zemin: 'imsak', paletRenk: '#2E7D32' },
    { zemin: 'kusluk', paletRenk: '#2E7D32' },
  ] as const;
  const fotolar = [
    { ekran: [412, 915], gorsel: [4000, 3000], foto: { x: 0.5, y: 0.5, yakinlik: 1 } },
    { ekran: [412, 915], gorsel: [4000, 3000], foto: { x: 0, y: 0.5, yakinlik: 1 } },
    { ekran: [412, 915], gorsel: [3000, 4000], foto: { x: 0.8, y: 0.2, yakinlik: 2 } },
    { ekran: [1080, 2400], gorsel: [1000, 1000], foto: { x: 1, y: 1, yakinlik: 1.5 } },
  ];
  return {
    tasarimGenisligi: YAZI_TASARIM_GENISLIGI,
    yazi: YAZI_OLCULERI,
    sus: SUS_GEOMETRISI,
    perde: PERDE_GEOMETRISI,
    yanPay: { mihrap: yaziYanPayiKesri('mihrap'), diger: yaziYanPayiKesri('yildiz') },
    susCarpani: [0, 0.25, 0.5, 1].map((b) => ({ belirginlik: b, beklenen: susCarpani(b) })),
    besKoseliYildiz: { cx: 100, cy: 50, dis: 14, ic: 6.5, beklenen: besKoseliYildiz(100, 50, 14, 6.5).split(' ').map((n) => n.split(',').map(Number)) },
    renkler: renkler.map((r) => ({ ...r, beklenen: duvarRenkleri(ayar(r.zemin, r.paletRenk)) })),
    foto: fotolar.map((f) => ({ ...f, beklenen: fotoYerlesimi(f.ekran[0], f.ekran[1], f.gorsel[0], f.gorsel[1], f.foto) })),
  };
}

const yuvarla = (v: number) => Math.round(v * 1e6) / 1e6;

/**
 * Kilit ekranı saat alanı: bantlar, cisim kaçışı, süs solması ve ölçüm. Profiller sentetiktir
 * (240 satır): Android büyük saat + tarih şeridi + kilit simgesi; iPhone üstte saat; başka duvar
 * kâğıdı (her yer dolu); boş.
 */
function saatOrnegi() {
  const alanlar: (SaatAlani | null)[] = [null, [0.26, 0.64], [0.3, 0.5], [0.1, 0.7], [0.06, 0.3], [0.5, 0.82], [0.02, 0.62]];
  const platformlar: DuvarPlatformu[] = ['android', 'ios'];
  const bantlar = platformlar.flatMap((p) => alanlar.map((alan) => ({ platform: p, alan, beklenen: izinliBantlar(p, 'kilit', alan) })));
  const kutular: (readonly [number, number, number, number] | null)[] = [null, [0.1, 0.66, 0.9, 0.82], [0.1, 0.1, 0.9, 0.24], [0.1, 0.42, 0.9, 0.76]];
  const cisim: unknown[] = [];
  for (const g of DUVAR_GOKLERI) {
    const c = GOK_SAHNELERI[g].cisim;
    if (!c) continue;
    for (const kutu of kutular)
      for (const alan of [null, [0.26, 0.64] as SaatAlani, [0.08, 0.34] as SaatAlani])
        cisim.push({ gok: g, kutu, alan, oran: 2.1667, beklenen: cisimKonumuSec(c, kutu, 2.1667, alan) });
  }
  const solma = [0, 0.2, 0.25, 0.26, 0.3, 0.45, 0.6, 0.62, 0.64, 0.65, 0.66, 0.7].map((y) => ({ y, alan: [0.26, 0.64], beklenen: yuvarla(saatSolmasi(y, [0.26, 0.64])) }));
  const degme = [[0.1, 0.2], [0.2, 0.27], [0.3, 0.4], [0.63, 0.7], [0.64, 0.7], [0.7, 0.8]].map(([a, b]) => ({ y1: a, y2: b, alan: [0.26, 0.64], beklenen: saateDegiyor(a, b, [0.26, 0.64]) }));
  const profil = (dolu: [number, number][], n = 240) => Array.from({ length: n }, (_, i) => (dolu.some(([a, b]) => i / n >= a && i / n < b) ? 0.3 : 0.004));
  const profiller: [string, number[]][] = [
    ['android-buyuk-saat', profil([[0, 0.03], [0.08, 0.1], [0.3, 0.65], [0.87, 0.9]])],
    ['ios-ustte-saat', profil([[0, 0.025], [0.09, 0.12], [0.13, 0.31], [0.9, 0.93]])],
    ['tarih-saate-yakin', profil([[0.27, 0.29], [0.295, 0.6]])],
    ['baska-duvar', profil([[0, 0.7]])],
    ['bos', profil([])],
    ['yalniz-durum-cubugu', profil([[0, 0.03]])],
    ['kisa', [0.5, 0.5]],
  ];
  const olcum = profiller.map(([ad, p]) => ({ ad, profil: p, beklenen: saatAlaniBul(p) }));
  return { varsayilan: VARSAYILAN_SAAT_ALANI, disSinir: KILIT_DIS_SINIR, bantlar, cisim, solma, degme, olcum, normalize: [[0.3, 0.55], [0.5, 0.2], [-1, 2], [0.1, 0.9], [0.4], 'x', null].map((ham) => ({ ham, beklenen: saatAlaniNormalize(ham) })) };
}

/** Anlar (`duvarAnlari.ts`): seçim, sonraki sınır, resim yeri, yerleşim aşamaları ve durum yazısının yeri. */
function anOrnegi() {
  const T = 1798189200000;
  const dk = (n: number) => T + n * 60000;
  const pencereler: AnPenceresi[] = [
    { an: 'bayram', bas: dk(-300), bit: dk(400) },
    { an: 'cuma', bas: dk(-45), bit: dk(40) },
    { an: 'cikis', bas: dk(40), bit: dk(100) },
    { an: 'iftar', bas: dk(400), bit: dk(445) },
  ];
  const durumlar: NativeAnDurumu[] = [
    NATIVE_DURUM_YOK,
    { namazda: dk(10), camide: null, camideCuma: false },
    { namazda: dk(10), camide: dk(30), camideCuma: false },
    { namazda: null, camide: dk(500), camideCuma: true },
    { namazda: dk(-400), camide: dk(-400), camideCuma: false },
  ];
  const simdiler = [-301, -300, -45, 0, 39, 40, 100, 400, 444, 445].map(dk);
  const ekranlar = [[1080, 2400], [1080, 1920], [1440, 3200], [1080, 2520], [1600, 2560], [1179, 2556]] as const;
  const bantlar = [...IZINLI_BANTLAR.android.kilit, ...IZINLI_BANTLAR.ios.kilit];
  return {
    resim: AN_RESMI,
    perde: AN_PERDESI,
    durum: DURUM_OLCULERI,
    darAdimlar: DAR_ADIMLAR,
    saat: AN_SAATI,
    saatBantlari: (['kilit', 'ana'] as const).flatMap((ekran) =>
      ['google', 'samsung', ''].flatMap((marka) =>
        [null, [0.26, 0.64], [0.1, 0.3], [0.14, 0.7]].map((ham) => {
          const saatAlani = ham as readonly [number, number] | null;
          return { ekran, marka, saatAlani, beklenen: anBantlari('android', ekran, saatAlani, saatiUstte(marka)) };
        })
      )
    ),
    secim: durumlar.flatMap((durum) => simdiler.map((simdi) => ({ simdi, durum, beklenen: anSec(simdi, pencereler, durum), sinir: sonrakiAnSiniri(simdi, pencereler, durum) }))),
    pencereler,
    isik: DUVAR_ANLARI.flatMap((an) =>
      [null, [dk(-360), dk(-270), dk(150), dk(300), dk(390)] as const].flatMap((v) =>
        [-400, -360, -271, -270, 0, 299, 300, 389, 390, 1000, 1140].map(dk).map((simdi) => ({ an, vakitler: v, simdi, beklenen: anResmi(an, simdi, v) }))
      )
    ),
    yer: ekranlar.map(([g, y]) => ({ ekran: [g, y], resim: anResmiYerlesimi(g, y), konu: konuUstu(g, y), bantlar: konuUstuBantlar(bantlar, konuUstu(g, y)) })),
    asama: [true, false].flatMap((arapca) =>
      [true, false].flatMap((mealVar) =>
        [[], [[0.08, 0.26]], [[0.08, 0.2], [0.3, 0.61]]].map((dar) => {
          const girdi = { arapca, mealVar, merkez: 0.73, bantlar: IZINLI_BANTLAR.android.kilit, adimlar: KUCULTME_ADIMLARI, darBantlar: dar as unknown as readonly (readonly [number, number])[] };
          return { ...girdi, beklenen: yerlesimAsamalari(girdi).map(({ adimlar, ...a }) => ({ ...a, dar: adimlar === DAR_ADIMLAR })) };
        })
      )
    ),
    durumYeri: [0.05, 0.12, 0.2, 0.5, 0.7, 0.83].flatMap((merkez) =>
      [[0.1, 0.24], [0.66, 0.8], [0.08, 0.26]].map(([ust, alt]) => ({ merkez, yukseklik: 0.03, bantlar: IZINLI_BANTLAR.android.kilit, ust, alt, beklenen: durumYeri(merkez, 0.03, IZINLI_BANTLAR.android.kilit, ust, alt) }))
    ),
    degme: [0.6, 0.614, 0.616, 0.8].map((alt) => ({ alt, konu: 0.61, beklenen: konuyaDegiyor(alt, 0.61) })),
  };
}

export function duvarTasarimOrnegi() {
  // 2026-11-07 İstanbul benzeri vakitler (sabit epoch ms; saat dilimi bağımsız).
  const v: GunVakitleri = [1762489200000, 1762494300000, 1762514700000, 1762524000000, 1762528800000];
  const anlar = [v[0] - 1, v[0], v[1] - 1, v[1], v[2], v[3] + 60000, v[4], v[4] + 3600000];

  const yerlesim: unknown[] = [];
  const platformlar: DuvarPlatformu[] = ['android', 'ios'];
  const ekranlar: DuvarEkrani[] = ['kilit', 'ana'];
  for (const p of platformlar) {
    for (const e of ekranlar) {
      for (const istenen of [0, 0.15, 0.4, VARSAYILAN_MERKEZ[p][e], 0.95]) {
        for (const blok of [0.08, 0.17, 0.3, 0.9]) {
          const r = yaziYerlesimi(istenen, blok, IZINLI_BANTLAR[p][e]);
          yerlesim.push({ platform: p, ekran: e, istenen, blok, beklenen: r ? { ust: yuvarla(r.ust), bant: r.bant } : null });
        }
      }
    }
  }

  const kutular: (readonly [number, number, number, number] | null)[] = [null, [0.1, 0.6, 0.9, 0.7], [0.1, 0.3, 0.9, 0.36], [0.05, 0.2, 0.95, 0.9]];
  const cisim: unknown[] = [];
  for (const g of DUVAR_GOKLERI) {
    const c = GOK_SAHNELERI[g].cisim;
    if (!c) continue;
    for (const kutu of kutular) cisim.push({ gok: g, kutu, oran: 2.1667, beklenen: cisimKonumuSec(c, kutu, 2.1667) });
  }

  return {
    surum: 1,
    sahneler: GOK_SAHNELERI,
    izinliBantlar: IZINLI_BANTLAR,
    varsayilanMerkez: VARSAYILAN_MERKEZ,
    gok: { vakitler: v, ornekler: anlar.map((an) => ({ an, gok: vaktinGogu(an, v), sonrakiSinir: sonrakiGokSiniri(an, v) })) },
    yerlesim,
    cisim,
    cizim: cizimOrnegi(),
    saat: saatOrnegi(),
    an: anOrnegi(),
    okunurluk: [0, 0.05, 0.12, 0.18, 0.25, 0.35, 0.5, 0.7, 1].map((L) => ({ parlaklik: L, beklenen: okunurlukKarari(L) })),
    // Eski kayıt (yalnız v1 alanları) → yeni alanlar varsayılanla dolar; native ayrıştırıcı da aynısını yapmalı.
    normalize: [
      { ham: { acik: true, yer: 'kilit', zemin: 'gece', arapca: false, paletRenk: '#2E7D32' }, beklenen: duvarAyariNormalize({ acik: true, yer: 'kilit', zemin: 'gece', arapca: false, paletRenk: '#2E7D32' }) },
      { ham: { zemin: 'foto', foto: { dosya: '../x.jpg', karartma: 2 }, yazi: { olcek: 9, hiza: 'x' } }, beklenen: duvarAyariNormalize({ zemin: 'foto', foto: { dosya: '../x.jpg', karartma: 2 }, yazi: { olcek: 9, hiza: 'x' } }) },
      { ham: { saatAlani: [0.3, 0.55] }, beklenen: duvarAyariNormalize({ saatAlani: [0.3, 0.55] }) },
      { ham: { saatAlani: [0.5, 0.2] }, beklenen: duvarAyariNormalize({ saatAlani: [0.5, 0.2] }) },
      { ham: { saatAlani: 'x' }, beklenen: duvarAyariNormalize({ saatAlani: 'x' }) },
      { ham: { an: { acik: false, durum: false, kilitY: 2, anaY: 'x' } }, beklenen: duvarAyariNormalize({ an: { acik: false, durum: false, kilitY: 2, anaY: 'x' } }) },
    ],
  };
}
