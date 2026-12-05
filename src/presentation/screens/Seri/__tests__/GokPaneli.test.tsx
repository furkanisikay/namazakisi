import React from 'react';
import { act } from 'react-test-renderer';
import renderer from 'react-test-renderer';

// react-native-svg mock reçetesi — task-4-report.md'deki reçeteyle AYNI.
// Her bileşen düz bir STRING'e indirgenir (React.createElement ÇAĞIRMA —
// nativewind'in cssInterop babel eklentisi jest.mock fabrikasında
// "_ReactNativeCSSInterop scope dışı" hatası veriyor, doğrulandı).
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Svg: 'Svg',
  G: 'G',
  Defs: 'Defs',
  RadialGradient: 'RadialGradient',
  LinearGradient: 'LinearGradient',
  Path: 'Path',
  Circle: 'Circle',
  Ellipse: 'Ellipse',
  Line: 'Line',
  Rect: 'Rect',
  Stop: 'Stop',
  Use: 'Use',
  Text: 'Text',
}));

jest.mock('../../../../core/theme', () => ({
  useRenkler: () => ({
    birincil: '#4CAF50',
    metinIkincil: '#757575',
    birincilMetin: '#FFFFFF',
  }),
}));

// react-native-reanimated mock reçetesi (ortak-notlar.md, aynen kullan + iki
// ekleme): taban `.../mock` NOOP'tur; `withRepeat`/`withTiming`/`withDelay`
// çağrı ARGÜMANLARINI (süre/gecikme) ölçmek için `jest.fn(...)` ile sarılır
// (düz fonksiyon oldukları için varsayılan mock'ta `toHaveBeenCalledWith`
// çalışmaz), `useReducedMotion` mock'ta hiç YOK, elle eklenir. Task 3:
// `withRepeat` de aynı şekilde sarıldı — parıltı/nabız sonsuz döngüsünü
// kurar, "reduced motion açıkken HİÇ çağrılmadı" iddiası bunsuz ölçülemez.
jest.mock('react-native-reanimated', () => {
  const m = require('react-native-reanimated/mock');
  return {
    ...m,
    withRepeat: jest.fn(m.withRepeat),
    withTiming: jest.fn(m.withTiming),
    cancelAnimation: jest.fn(),
    withDelay: jest.fn(m.withDelay),
    useReducedMotion: jest.fn(() => false),
  };
});

jest.mock('@expo/vector-icons/FontAwesome5', () => 'FontAwesome5');

import { GokPaneli } from '../GokPaneli';
import { Parilti } from '../Parilti';
import { BugununNabzi } from '../BugununNabzi';
import { AnimasyonluYildiz, yildizOpakligi } from '../AnimasyonluYildiz';
import { aylikIzgaraOlustur } from '../../../../core/seri/aylikIzgara';
import { zincirBaglari } from '../../../../core/seri/zincir';
import { gokErisimEtiketi } from '../../../../core/seri/gokErisimEtiketi';
import { acilisCizelgesi } from '../../../../core/seri/acilisCizelgesi';
import { GOK_TONLARI, GOK_ZAMANLAMA } from '../sabitler';
import { GokHareketiBaglami } from '../gokHareketi';

const { G, Path, Text: SvgTextMock } = require('react-native-svg');
const {
  withTiming: withTimingMock,
  withDelay: withDelayMock,
  withRepeat: withRepeatMock,
  cancelAnimation: cancelAnimationMock,
  useReducedMotion: useReducedMotionMock,
} = require('react-native-reanimated');

const TAM_GUN_ESIGI = 5;

function ornekIzgaraKur() {
  // Temmuz 2026: 1 Temmuz Çarşamba -> ızgara pazartesiden (29 Haziran) başlar,
  // Ağustos'un ilk birkaç günüyle biter. Bilinçli olarak birkaç 5/5 gün +
  // birkaç kısmi gün + bir dondurulmuş gün içerir ki zincir/yıldız çeşitliliği
  // test edilebilsin.
  const kayitlar: Record<string, boolean[]> = {
    '2026-07-01': [true, true, true, true, true],
    '2026-07-02': [true, true, true, true, true],
    '2026-07-03': [true, true, false, false, false],
    '2026-07-06': [true, false, false, false, false],
  };
  const izgara = aylikIzgaraOlustur({
    yil: 2026,
    ay: 6, // Temmuz (0-tabanlı)
    kayitlar,
    dondurulmusTarihler: new Set(['2026-07-04']),
    bugun: '2026-07-10',
  });
  const zincirler = zincirBaglari(izgara, TAM_GUN_ESIGI);
  return { izgara, zincirler };
}

function render(ui: React.ReactElement): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(ui);
  });
  return tree;
}

/** Panelin ölçüm View'ına gerçek bir layout genişliği simüle eder. */
function genislikSimuleEt(tree: renderer.ReactTestRenderer, genislik: number) {
  const govde = tree.root.findByProps({ testID: 'gok-paneli-govde' });
  act(() => {
    govde.props.onLayout({ nativeEvent: { layout: { width: genislik, height: 0, x: 0, y: 0 } } });
  });
}

describe('GokPaneli', () => {
  beforeEach(() => {
    withTimingMock.mockClear();
    withDelayMock.mockClear();
    withRepeatMock.mockClear();
    useReducedMotionMock.mockReturnValue(false);
  });

  test('onLayout gelmeden çökmez', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    expect(() =>
      render(
        <GokPaneli
          izgara={izgara}
          zincirler={zincirler}
          ayAdi="Temmuz 2026"
          bugun="2026-07-10"
          tamGunEsigi={TAM_GUN_ESIGI}
          mevcutSeri={3}
        />
      )
    ).not.toThrow();
  });

  test('onLayout ile genişlik geldikten sonra doğru sayıda yıldız (izgara.length kadar G) render eder', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );

    genislikSimuleEt(tree, 350);

    // Her yıldız kendi `<G transform="translate(...) scale(...)">` içinde
    // konumlanır; ızgara katmanının tamamını (0, HEADER_YUKSEKLIK) kadar
    // kaydıran TEK bir sarmalayıcı `<G>` da vardır (scale içermez) — o yüzden
    // `scale(` içeren transform'a göre süzülür, ham G sayısı izgara.length+1'dir.
    const yildizGruplari = tree.root
      .findAll((d) => ((d.type as unknown) === G || (d.type as unknown) === 'Use') && typeof d.props.transform === 'string' && d.props.transform.includes('scale('));
    // Gelecek günler animasyonsuz `<Use>`, diğerleri animasyonlu `<G>`; toplam hücre sayısı.
    expect(yildizGruplari).toHaveLength(izgara.length);
  });

  test('zincir yolu (Path) sayısı zincirBaglari çıktısıyla birebir uyumludur', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );

    genislikSimuleEt(tree, 350);

    expect(zincirler.length).toBeGreaterThan(0); // ornekIzgaraKur zincir uretecek sekilde kuruldu
    expect(tree.root.findAllByType(Path)).toHaveLength(zincirler.length);
  });

  test('erişim etiketi panelde ve gokErisimEtiketi çıktısıyla birebir aynı', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );

    const govde = tree.root.findByProps({ testID: 'gok-paneli-govde' });
    expect(govde.props.accessibilityRole).toBe('image');
    expect(govde.props.accessible).toBe(true);
    expect(govde.props.accessibilityLabel).toBe(
      gokErisimEtiketi(izgara, 'Temmuz 2026', 3, TAM_GUN_ESIGI)
    );
  });

  test('KRITIK (inceleme bulgusu #1 — kontrast): ay adı ve gün harfleri koyu panelin İÇİNDE (RN Text, SVG dışında), tema token DEĞİL sabit sahne tonuyla çizilir', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );
    genislikSimuleEt(tree, 350);

    // RN Text (SVG Text Arap harflerini bağlamaz); koyu panelin içinde, header payında.
    const ayAdiMetni = tree.root.findByProps({ testID: 'gok-ay-adi' });
    expect(ayAdiMetni.props.children).toBe('Temmuz 2026');
    // Sabit gök sahnesi tonu (AGENTS.md'nin tek istisnası) — tema `renkler.*`
    // DEĞİL; panelin dışına taşınsaydı bu değer açık temada okunmaz olurdu.
    expect(ayAdiMetni.props.style.color).toBe(GOK_TONLARI.AY_ADI);
    // Ay adı SVG'ye geri dönmez.
    // (Mock'ta SVG Text de 'Text' dizesi; SVG metnini `fill` ayırır.)
    expect(tree.root.findAllByType(SvgTextMock).some((d) => d.props.children === 'Temmuz 2026' && d.props.fill !== undefined)).toBe(false);

    const gunHarfi = tree.root.findByProps({ testID: 'gok-gun-adi-0' });
    expect(gunHarfi.props.children).toBe('P');
    expect(gunHarfi.props.style.color).toBe(GOK_TONLARI.GUN_ADI);
  });

  test('KRITIK (inceleme bulgusu #2 — zincir): ikisiTam düz bağ, yıldız merkezlerinden İÇERİ ÇEKİLMİŞ uçlarla çizilir (halka/bloom bölgesinin İÇİNDEN geçmez)', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );
    genislikSimuleEt(tree, 350);

    // 2026-07-01 ve 2026-07-02 ardışık, ornekIzgaraKur'da ikisi de 5/5 ve aynı
    // satırda (satır sarması değil) -> aralarındaki bağ ikisiTam + düz olmalı.
    const idx = izgara.findIndex((g) => g.tarih === '2026-07-01');
    const bagSirasi = zincirler.findIndex((b) => b.indeks === idx);
    expect(bagSirasi).toBeGreaterThanOrEqual(0);
    expect(zincirler[bagSirasi].ikisiTam).toBe(true);
    expect(zincirler[bagSirasi].satirSarmasi).toBe(false);

    // Gün numaraları izgara sırasıyla render edilir ve `x=merkez.x` taşır —
    // yıldızın GERÇEK merkezini (GokPaneli'nin özel geometri sabitlerini
    // tekrarlamadan) buradan okuyoruz.
    const gunNumaralari = tree.root.findAllByType(SvgTextMock).slice(0, izgara.length);
    const merkezXBaslangic = gunNumaralari[idx].props.x as number;
    const merkezXBitis = gunNumaralari[idx + 1].props.x as number;

    const yol = tree.root.findAllByType(Path)[bagSirasi].props.d as string;
    const sayilar = yol.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const yolBaslangicX = sayilar[0];

    // Inceleme öncesi: yolBaslangicX === merkezXBaslangic (merkez-merkez, bosluk
    // yok sayılıyordu) -> bağ yıldızın halka/bloom bölgesinin içinden geçiyordu.
    // Düzeltme sonrası: baslangic, iki merkez arasında, ilk merkezin KESİNLİKLE
    // içinde (merkeze eşit değil) olmalı.
    expect(yolBaslangicX).toBeGreaterThan(merkezXBaslangic);
    expect(yolBaslangicX).toBeLessThan(merkezXBitis);
  });

  test('boş izgarada (hiç zincir bağı yokken) çökmez', () => {
    const izgara = aylikIzgaraOlustur({
      yil: 2026,
      ay: 6,
      kayitlar: {},
      dondurulmusTarihler: new Set(),
      bugun: '2026-06-01',
    });
    const tree = render(
      <GokPaneli izgara={izgara} zincirler={[]} ayAdi="Temmuz 2026" bugun="2026-06-01" tamGunEsigi={5} mevcutSeri={0} />
    );
    genislikSimuleEt(tree, 350);
    expect(tree.root.findAllByType(Path)).toHaveLength(0);
  });

  test('AÇILIŞ ANİMASYONU (2a — zincir): strokeDasharray STATİK, strokeDashoffset animatedProps ile taşınır ve mount anında henüz ÇİZİLMEMİŞ (offset === dasharray)', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );
    genislikSimuleEt(tree, 350);

    expect(zincirler).toHaveLength(1); // ornekIzgaraKur -> yalnız 07-01<->07-02 bağı (tek bağ smoke testi)
    const bagYolu = tree.root.findAllByType(Path)[0];

    // "dasharray statik + dashoffset animasyonlu" iddiası (ortak-notlar.md):
    // strokeDasharray düz sayısal prop, animatedProps.strokeDashoffset ayrı.
    expect(typeof bagYolu.props.strokeDasharray).toBe('number');
    expect(bagYolu.props.strokeDasharray).toBeGreaterThan(0);
    expect(typeof bagYolu.props.animatedProps.strokeDashoffset).toBe('number');

    // Mount anında (efekt henüz "withTiming" ile 0'a inmeden ÖNCEKİ render
    // turunun anlık görüntüsü) offset === dasharray -> yol tamamen GİZLİ.
    expect(bagYolu.props.animatedProps.strokeDashoffset).toBe(bagYolu.props.strokeDasharray);

    // withDelay/withTiming gerçekten çağrıldı (bağ zamanı acilisCizelgesi'nden
    // geliyor, 0'a animasyonlanıyor).
    expect(withDelayMock).toHaveBeenCalled();
    expect(withTimingMock).toHaveBeenCalledWith(0, expect.objectContaining({ duration: expect.any(Number) }));
  });

  test('AÇILIŞ ANİMASYONU (2b — yıldız girişi): üç kademe (5/5 · hedef-tuttu · diğer) ayrı sürelerle withTiming çağırır', () => {
    // TAM_GUN_ESIGI=5 ile "hedef tuttu" kademesi hiç oluşamaz (5/5 dışında
    // esiği tutmanın tek yolu >=5 kılınan, yani zaten tam) — bu test için
    // esik=3 ile ayrı bir izgara kuruluyor (acilisCizelgesi.test.ts'teki
    // "esik=3" desenine benzer).
    const kayitlar: Record<string, boolean[]> = {
      '2026-07-01': [true, true, true, true, true], // 5/5 -> GIRIS_TAM
      '2026-07-02': [true, true, true, true, false], // 4/5, esik=3 -> hedef tuttu -> GIRIS_HEDEF
      '2026-07-03': [true, false, false, false, false], // 1/5 -> diger -> GIRIS_SADE
    };
    const izgara = aylikIzgaraOlustur({
      yil: 2026,
      ay: 6,
      kayitlar,
      dondurulmusTarihler: new Set(),
      bugun: '2026-07-10',
    });
    const zincirler = zincirBaglari(izgara, 3);
    const tree = render(
      <GokPaneli izgara={izgara} zincirler={zincirler} ayAdi="Temmuz 2026" bugun="2026-07-10" tamGunEsigi={3} mevcutSeri={3} />
    );
    genislikSimuleEt(tree, 350);

    const sureler = withTimingMock.mock.calls.map(([, cfg]: [unknown, { duration?: number }]) => cfg?.duration);
    expect(sureler).toContain(GOK_ZAMANLAMA.GIRIS_TAM_MS);
    expect(sureler).toContain(GOK_ZAMANLAMA.GIRIS_HEDEF_MS);
    expect(sureler).toContain(GOK_ZAMANLAMA.GIRIS_SADE_MS);
  });

  test('AÇILIŞ ANİMASYONU: azaltılmış hareket (useReducedMotion=true) açıkken hiçbir animasyon KURULMUYOR — bağ/yıldız mount anında NİHAİ durumda doğar', () => {
    useReducedMotionMock.mockReturnValue(true);
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );
    genislikSimuleEt(tree, 350);

    // withTiming/withDelay hiç çağrılmadı — animasyon objesi hiç kurulmadı.
    expect(withTimingMock).not.toHaveBeenCalled();
    expect(withDelayMock).not.toHaveBeenCalled();

    const bagYolu = tree.root.findAllByType(Path)[0];
    expect(bagYolu.props.animatedProps.strokeDashoffset).toBe(0); // nihai: tam çizili

    const idx = izgara.findIndex((g) => g.tarih === '2026-07-01'); // 5/5, digerAy=false -> nihai opacity 1
    const yildizGruplari = tree.root
      .findAllByType(G)
      .filter((d) => typeof d.props.transform === 'string' && d.props.transform.includes('scale('));
    expect(yildizGruplari[idx].props.animatedProps.opacity).toBe(1);
  });

  test('AÇILIŞ ANİMASYONU (2c — oynatıldı nöbetçisi): mevcut bağ/yıldız veri güncellemesinde YENİDEN BAŞLAMAZ; ilk oynatımdan SONRA beliren bağ NİHAİ durumda doğar', () => {
    const { izgara, zincirler } = ornekIzgaraKur();

    // İlk mount: bağ HENÜZ YOK (zincirler=[]) -> yalnız yıldızlar oynar.
    const tree = render(
      <GokPaneli izgara={izgara} zincirler={[]} ayAdi="Temmuz 2026" bugun="2026-07-10" tamGunEsigi={TAM_GUN_ESIGI} mevcutSeri={3} />
    );
    genislikSimuleEt(tree, 350);

    const yildizCagriSayisi = withTimingMock.mock.calls.length;
    expect(yildizCagriSayisi).toBeGreaterThan(0); // yıldızlar oynadı

    // Mevcut yıldız bileşen ÖRNEĞİ aynı kalırken (key=gun.tarih değişmedi)
    // ikinci bir render tetikle (küçük bir genişlik değişimi) — animasyon
    // YENİDEN BAŞLAMAMALI: `useEffect` `deps=[]` olduğu için ikinci render'da
    // TEKRAR çalışmaz, dolayısıyla withTiming/withDelay çağrı sayısı artmaz
    // (NOT: mock'un `useSharedValue`'su gerçek reanimated'ın aksine render'lar
    // arası KALICI değildir — bu yüzden burada "nihai opacity" DEĞERİ değil,
    // "efekt yeniden tetiklenmedi" ÇAĞRI SAYISI doğrulanıyor; asıl garanti
    // zaten React'in `useEffect(fn, [])` sözleşmesidir).
    genislikSimuleEt(tree, 351);
    expect(withTimingMock.mock.calls.length).toBe(yildizCagriSayisi);

    // Şimdi GERÇEK zincirler'i (bir bağ içeren) geçirerek güncelle — bu bağ
    // İLK KEZ mount olur, ama `oynatildiRef.current` artık `true` (ilk mount
    // effect'i çoktan çalıştı) -> animasyon OYNAMADAN nihai (offset=0) doğar.
    act(() => {
      tree.update(
        <GokPaneli
          izgara={izgara}
          zincirler={zincirler}
          ayAdi="Temmuz 2026"
          bugun="2026-07-10"
          tamGunEsigi={TAM_GUN_ESIGI}
          mevcutSeri={3}
        />
      );
    });

    const bagCagriSayisiOncesi = withTimingMock.mock.calls.length;
    const bagYolu = tree.root.findAllByType(Path)[0];
    expect(bagYolu.props.animatedProps.strokeDashoffset).toBe(0); // dogrudan nihai
    // Sonradan mount olan bağ için withTiming/withDelay HİÇ çağrılmadı (erken
    // dönüş — oynatilacakMi=false).
    expect(withTimingMock.mock.calls.length).toBe(bagCagriSayisiOncesi);
  });

  test('SÜREKLİ HAREKET (3a — parıltı): yalnız 5/5 (tam) günlerde kurulur, süreler yıldızdan yıldıza FARKLIDIR (faz farkı nöbetçisi)', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    // ornekIzgaraKur -> 2026-07-01 ve 2026-07-02 iki AYRI 5/5 gün içerir.
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );
    genislikSimuleEt(tree, 350);

    const tamGunSayisi = izgara.filter(
      (g) => g.durum.tip === 'kilindi' && g.durum.vakitler.filter(Boolean).length === 5
    ).length;
    expect(tamGunSayisi).toBe(2);

    // Parıltı yalnız 5/5 günlerde: overlay sayısı tam gün sayısıyla birebir.
    // `Animated.View` mock'ta GERÇEK RN `View`'dur (forwardRef) — bu yüzden
    // `testID` hem composite (forwardRef) hem HOST düğümde görünür; yalnız
    // HOST eşleşmeleri (`typeof type === 'string'`) sayılır, aksi halde
    // sayım ikiye katlanır.
    const pariltiKatmanlari = tree.root
      .findAllByProps({ testID: 'seri-parilti' })
      .filter((d) => typeof d.type === 'string');
    expect(pariltiKatmanlari).toHaveLength(tamGunSayisi);

    // withRepeat gerçekten kuruldu (sonsuz döngü).
    expect(withRepeatMock).toHaveBeenCalled();

    // Faz farkı nöbetçisi: parıltıya özgü süreler (>= PARILTI_SURE_TABAN_MS;
    // giriş süreleri en fazla GIRIS_TAM_MS=380, nabız NABIZ_SURE_MS=3200 —
    // ikisi de bu eşiğin altında, filtre yalnız parıltıyı yakalar) YILDIZDAN
    // YILDIZA FARKLI olmalı — hepsi aynıysa senkron yanıp söner (yapay durur).
    const pariltiSureleri = withTimingMock.mock.calls
      .map(([, cfg]: [unknown, { duration?: number }]) => cfg?.duration)
      .filter((d: number | undefined): d is number => typeof d === 'number' && d >= GOK_ZAMANLAMA.PARILTI_SURE_TABAN_MS);
    expect(pariltiSureleri).toHaveLength(tamGunSayisi);
    expect(new Set(pariltiSureleri).size).toBe(tamGunSayisi); // hepsi BİRBİRİNDEN farklı

    // Faz farkı gecikmede de var: parıltı gecikmesi her zaman cizelge.toplam'dan
    // BÜYÜKTÜR (açılış zinciri bitmeden başlamaz — GokPaneli'nin kendi
    // hesapladığıyla AYNI algoritma burada da çalıştırılır, bkz. acilisCizelgesi
    // import'u) — bu eşikle giriş gecikmelerinden ayrıştırılır.
    const cizelge = acilisCizelgesi(izgara, zincirler, {
      cizgiOnce: GOK_ZAMANLAMA.CIZGI_ONCE_MS,
      segNormal: GOK_ZAMANLAMA.SEG_NORMAL_MS,
      segVurgu: GOK_ZAMANLAMA.SEG_VURGU_MS,
      kopukBosluk: GOK_ZAMANLAMA.KOPUK_BOSLUK_MS,
    });
    const pariltiGecikmeleri = withDelayMock.mock.calls
      .map(([gecikme]: [number]) => gecikme)
      .filter((g: number) => g > cizelge.toplam);
    expect(pariltiGecikmeleri).toHaveLength(tamGunSayisi);
    expect(new Set(pariltiGecikmeleri).size).toBe(tamGunSayisi);
  });

  test('SÜREKLİ HAREKET (3a — parıltı dip nöbetçisi): gecikme dolmadan (mount anında) opaklık 0dır — Faz 1de bu katman hiç yoktu', () => {
    // İNCELEME BULGUSU (düzeltildi): paylaşılan değer ÖNCEDEN 0.25 ile
    // doğuyordu; `withDelay` yalnız ANİMASYONU geciktirir, GÖRÜNÜRLÜĞÜ değil
    // — açılış zinciri bitmeden 5/5 hücrelerinde sabit bir hâle lekesi
    // duruyordu. Şimdi dip HER ZAMAN 0.
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );
    genislikSimuleEt(tree, 350);

    const pariltiKatmanlari = tree.root
      .findAllByProps({ testID: 'seri-parilti' })
      .filter((d) => typeof d.type === 'string');
    expect(pariltiKatmanlari.length).toBeGreaterThan(0);
    for (const katman of pariltiKatmanlari) {
      const stilDizisi = katman.props.style as Array<{ opacity?: number }>;
      const animatedStil = stilDizisi[stilDizisi.length - 1];
      expect(animatedStil.opacity).toBe(0);
    }
  });

  test('SÜREKLİ HAREKET (3a — parıltı konumu): "ust" hesabına HEADER_YUKSEKLIK dahildir (silinse hiçbir test yakalamazdı — nöbetçi)', () => {
    // Aynı gün HEM "bugün" (BugununNabzi) HEM 5/5 (Parilti) olsun diye tek-günlük
    // özel bir ızgara kuruldu. İkisi de Svg'nin DIŞINDA, header'lı koordinatta
    // çizilir; Svg İÇİNDEKİ yıldız ise header'sız `translate(x y)` taşır ve
    // ızgara katmanı `translate(0 46)` ile kaydırılır → yıldızın G merkezi +
    // HEADER_YUKSEKLIK, iki overlay'in merkezine EŞİT olmalı.
    const kayitlar: Record<string, boolean[]> = {
      '2026-07-05': [true, true, true, true, true],
    };
    const izgara = aylikIzgaraOlustur({
      yil: 2026,
      ay: 6,
      kayitlar,
      dondurulmusTarihler: new Set(),
      bugun: '2026-07-05',
    });
    const zincirler = zincirBaglari(izgara, TAM_GUN_ESIGI);
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-05"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={1}
      />
    );
    genislikSimuleEt(tree, 350);

    const nabiz = tree.root.findByType(BugununNabzi);
    const parilti = tree.root.findByType(Parilti);
    // HEADER_YUKSEKLIK = 46 (GokPaneli.tsx'teki dokümante, stabil sabit).
    // `+ HEADER_YUKSEKLIK` terimi (iki overlay'den birinde) silinse fark 46 ya
    // da −46 çıkar ve test DÜŞER.
    const HEADER_YUKSEKLIK_BEKLENEN = 46;
    const yildizG = tree.root
      .findAllByType(G)
      .find((g) => typeof g.props.transform === 'string' && g.props.transform.startsWith('translate(') && g.props.transform.includes('scale('))!;
    const [, yildizY] = /translate\(([-\d.e]+) ([-\d.e]+)\)/.exec(yildizG.props.transform)!.slice(1).map(Number);
    expect(parilti.props.ust + parilti.props.boyut / 2).toBeCloseTo(yildizY + HEADER_YUKSEKLIK_BEKLENEN, 6);
    expect(nabiz.props.merkezY).toBeCloseTo(yildizY + HEADER_YUKSEKLIK_BEKLENEN, 6);

    // Yatayda header ofseti YOK — sol, merkez.x'ten dolaysız türetilir.
    const solFarki = parilti.props.sol + parilti.props.boyut / 2 - nabiz.props.merkezX;
    expect(solFarki).toBeCloseTo(0, 6);
  });

  test('SÜREKLİ HAREKET (3b — nabız): yalnız bugünün hücresinde kurulur', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );
    genislikSimuleEt(tree, 350);

    // Nabız tek bir Animated.View'dir (Svg'nin DIŞINDA) — ayda tek "bugün".
    expect(tree.root.findAllByType(BugununNabzi)).toHaveLength(1);
    expect(
      tree.root.findAllByProps({ testID: 'seri-bugun-nabzi' }).filter((d) => typeof d.type === 'string')
    ).toHaveLength(1);

    // withRepeat NABIZ_SURE_MS ile çağrıldı.
    const nabizSureleri = withTimingMock.mock.calls
      .map(([, cfg]: [unknown, { duration?: number }]) => cfg?.duration)
      .filter((d: number | undefined) => d === GOK_ZAMANLAMA.NABIZ_SURE_MS);
    expect(nabizSureleri.length).toBeGreaterThan(0);
  });

  test('SÜREKLİ HAREKET (3c — azaltılmış hareket): parıltı/nabız HİÇ kurulmaz — parıltı hiç RENDER edilmez, nabız Faz 1 statik değerleriyle doğar', () => {
    useReducedMotionMock.mockReturnValue(true);
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
      />
    );
    genislikSimuleEt(tree, 350);

    expect(withRepeatMock).not.toHaveBeenCalled();
    expect(withTimingMock).not.toHaveBeenCalled();
    expect(withDelayMock).not.toHaveBeenCalled();

    // Parıltı — Faz 1'de bu katman hiç yoktu, azaltılmış hareket açıkken de
    // HİÇ render edilmemeli (global-constraints.md "Faz 1 nihai görünüm DEĞİŞMEZ").
    expect(tree.root.findAllByProps({ testID: 'seri-parilti' })).toHaveLength(0);

    // Nabız — Faz 1'deki STATİK "bugün" karesiyle BİREBİR aynı değerlerle doğar.
    const bugunKaresi = tree.root
      .findAllByProps({ testID: 'seri-bugun-nabzi' })
      .find((d) => typeof d.type === 'string')!;
    const stiller = bugunKaresi.props.style as Array<Record<string, unknown>>;
    const animatedStil = stiller[stiller.length - 1] as { opacity: number; transform: Array<{ scale: number }> };
    expect(animatedStil.opacity).toBe(0.4);
    expect(animatedStil.transform[0].scale).toBe(1);
  });

  test('TAKILMA KÖK NEDENİ (nöbetçi): sonsuz döngülü HİÇBİR animasyon bir Svg içinde değil', () => {
    // react-native-svg Android'de tek bir alt düğüm prop güncellemesi tüm Svg'nin
    // önbellek bitmap'ini atar ve ağacın tamamını yeniden çizer (SvgView.drawOutput).
    // Nabız önceden içerik Svg'sinde bir AnimatedRect'ti → boşta bile saniyede ~60 tam
    // yeniden rasterleme; İlerleme'de kaydırma takılıyordu. Ölçüm: bütün ay 5/5.
    const kayitlar: Record<string, boolean[]> = {};
    for (let g = 1; g <= 31; g++) kayitlar[`2026-07-${String(g).padStart(2, '0')}`] = [true, true, true, true, true];
    const izgara = aylikIzgaraOlustur({ yil: 2026, ay: 6, kayitlar, dondurulmusTarihler: new Set(), bugun: '2026-07-31' });
    const zincirler = zincirBaglari(izgara, TAM_GUN_ESIGI);
    const tree = render(
      <GokPaneli izgara={izgara} zincirler={zincirler} ayAdi="Temmuz 2026" bugun="2026-07-31" tamGunEsigi={TAM_GUN_ESIGI} mevcutSeri={31} />
    );
    genislikSimuleEt(tree, 350);

    const svgler = tree.root.findAll((d) => (d.type as unknown) === 'Svg');
    const svgIcindeMi = (dugum: renderer.ReactTestInstance) => {
      for (let p = dugum.parent; p; p = p.parent) if ((p.type as unknown) === 'Svg') return true;
      return false;
    };
    // Sonsuz döngüler (nabız + her 5/5 parıltısı) — hepsi Svg DIŞINDA.
    const nabizlar = tree.root.findAllByType(BugununNabzi);
    const pariltilar = tree.root.findAllByType(Parilti);
    expect(nabizlar).toHaveLength(1);
    expect(pariltilar.length).toBeGreaterThan(20);
    for (const d of [...nabizlar, ...pariltilar]) expect(svgIcindeMi(d)).toBe(false);
    // withRepeat yalnız bu overlay'lerden kurulur (Svg içindeki bağ/yıldız animasyonları SONLUdur).
    expect(withRepeatMock).toHaveBeenCalledTimes(nabizlar.length + pariltilar.length);

    // İçerik Svg'si: açılıştan sonra hiç geçersiz kılınmayan büyük tuval. Düğüm sayısı raporda.
    const icerik = svgler.find((d) => d.props.testID === 'gok-icerik')!;
    const icerikDugumu = icerik.findAll((d) => typeof d.type === 'string').length;
    // AÇILIŞ HIZI TAVANI: yıldız görselleri `<Defs>`'te bir kez, hücreler `<Use>` ile çağırır.
    // Eskiden 714 düğümdü (her yıldız ~19 parça); Android'de her düğüm ayrı yerel nesne → açılış
    // saniyelerce sürüyordu. Yıldızı yeniden hücre başına çizmek bu tavanı deler.
    expect(icerikDugumu).toBeLessThan(250);
    const panelDugumu = tree.root.findByProps({ testID: 'gok-paneli' }).findAll((d) => typeof d.type === 'string').length;
    // eslint-disable-next-line no-console
    if (process.env.GOK_OLCUM) console.log(`gok-icerik host dugumu: ${icerikDugumu}, panel: ${panelDugumu}`);
  });

  test('BOŞTA SIFIR HAREKET: nabız/parıltı SONSUZ değil (bir nefes) ve kaydırma başlayınca durur', () => {
    cancelAnimationMock.mockClear();
    const kayitlar: Record<string, boolean[]> = { '2026-07-01': [true, true, true, true, true] };
    const izgara = aylikIzgaraOlustur({ yil: 2026, ay: 6, kayitlar, dondurulmusTarihler: new Set(), bugun: '2026-07-10' });
    const zincirler = zincirBaglari(izgara, TAM_GUN_ESIGI);
    const ui = (n: number) => (
      <GokHareketiBaglami.Provider value={n}>
        <GokPaneli izgara={izgara} zincirler={zincirler} ayAdi="Temmuz 2026" bugun="2026-07-10" tamGunEsigi={TAM_GUN_ESIGI} mevcutSeri={1} />
      </GokHareketiBaglami.Provider>
    );
    const tree = render(ui(0));
    genislikSimuleEt(tree, 350);
    expect(withRepeatMock).toHaveBeenCalled();
    for (const [, sayi, ters] of withRepeatMock.mock.calls) {
      expect(sayi).toBeGreaterThan(0); // -1 = sonsuz YASAK
      expect(sayi % 2).toBe(0); // çift → dinlenme hâline döner
      expect(ters).toBe(true);
    }
    expect(cancelAnimationMock).not.toHaveBeenCalled();
    act(() => tree.update(ui(1)));
    // Nabız + parıltı → ikisi de durdurulur.
    expect(cancelAnimationMock.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  test('YÜKLENİRKEN TAKILMA: kaydırma başlayınca açılış (bağ + yıldızlar) son karesine atlar', () => {
    cancelAnimationMock.mockClear();
    const { izgara, zincirler } = ornekIzgaraKur();
    const ui = (n: number) => (
      <GokHareketiBaglami.Provider value={n}>
        <GokPaneli izgara={izgara} zincirler={zincirler} ayAdi="Temmuz 2026" bugun="2026-07-10" tamGunEsigi={TAM_GUN_ESIGI} mevcutSeri={3} />
      </GokHareketiBaglami.Provider>
    );
    const tree = render(ui(0));
    genislikSimuleEt(tree, 350);
    expect(cancelAnimationMock).not.toHaveBeenCalled();
    act(() => tree.update(ui(1)));
    // Her (gelecek olmayan) yıldız ve her bağ kendi açılışını keser (nabız/parıltı bunun üstüne).
    const animasyonluYildiz = izgara.filter((g) => g.durum.tip !== 'gelecek').length;
    expect(cancelAnimationMock.mock.calls.length).toBeGreaterThanOrEqual(animasyonluYildiz + zincirler.length);
  });

  test('AY GEZİNTİSİ: gezinme verilince başlıkta oklar çizilir; sınırdaki ok devre dışıdır', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    const onceki = jest.fn();
    const buAya = jest.fn();
    const tree = render(
      <GokPaneli
        izgara={izgara}
        zincirler={zincirler}
        ayAdi="Temmuz 2026"
        bugun="2026-07-10"
        tamGunEsigi={TAM_GUN_ESIGI}
        mevcutSeri={3}
        gezinme={{ onceki, buAya }}
        ayAnahtari={2026 * 12 + 6}
      />
    );
    // Oklar ölçüm beklemeden ilk çizimde gelir (panel tahmini genişlikle hemen çizilir).
    expect(tree.root.findAllByProps({ testID: 'ay-onceki' }).length).toBeGreaterThan(0);
    genislikSimuleEt(tree, 350);
    const oncekiOk = tree.root.findAll((n) => n.props.testID === 'ay-onceki' && typeof n.props.onPress !== 'undefined')[0];
    act(() => oncekiOk.props.onPress());
    expect(onceki).toHaveBeenCalledTimes(1);
    const sonrakiOk = tree.root.findAll((n) => n.props.testID === 'ay-sonraki' && n.props.accessibilityState)[0];
    expect(sonrakiOk.props.accessibilityState).toEqual({ disabled: true });
    const buAyCipi = tree.root.findAll((n) => n.props.testID === 'ay-bu-ay' && typeof n.props.onPress === 'function')[0];
    act(() => buAyCipi.props.onPress());
    expect(buAya).toHaveBeenCalledTimes(1);
    // Ay adı okların altına girmesin: sağdan pay bırakılır.
    const ayAdi = tree.root.findByProps({ testID: 'gok-ay-adi' });
    expect(ayAdi.props.style.right).toBeGreaterThan(100);
  });

  test('AY GEZİNTİSİ: gezinme yoksa ok çizilmez (Seri tek başına)', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    const tree = render(
      <GokPaneli izgara={izgara} zincirler={zincirler} ayAdi="Temmuz 2026" bugun="2026-07-10" tamGunEsigi={TAM_GUN_ESIGI} mevcutSeri={3} />
    );
    genislikSimuleEt(tree, 350);
    expect(tree.root.findAllByProps({ testID: 'ay-onceki' })).toHaveLength(0);
  });

  // Aralık 2026: ızgara 30 Kasım'dan başlar. Seri 9 Kasım'dan beri sürüyor (önceki ay tam).
  function aySiniriIzgarasi() {
    const kayitlar: Record<string, boolean[]> = {};
    for (const t of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']) kayitlar[t] = [true, true, true, true, true];
    const izgara = aylikIzgaraOlustur({ yil: 2026, ay: 11, kayitlar, dondurulmusTarihler: new Set(), bugun: '2026-12-04' });
    return { izgara, zincirler: zincirBaglari(izgara, TAM_GUN_ESIGI) };
  }

  test('AY SINIRINI AŞAN SERİ: önceki ayın zincirdeki günü TAM parlaklıkta (soluk değil); zincirde olmayan komşu gün soluk kalır', () => {
    const { izgara, zincirler } = aySiniriIzgarasi();
    const tree = render(
      <GokPaneli izgara={izgara} zincirler={zincirler} ayAdi="Aralık 2026" bugun="2026-12-04" tamGunEsigi={TAM_GUN_ESIGI} mevcutSeri={25} oncesiBagli />
    );
    genislikSimuleEt(tree, 350);
    const yildizlar = tree.root.findAllByType(AnimasyonluYildiz);
    const kasim30 = yildizlar.find((y) => y.props.gun.tarih === '2026-11-30')!;
    expect(kasim30.props.gun.digerAy).toBe(true);
    expect(yildizOpakligi(kasim30.props.gun, TAM_GUN_ESIGI)).toBe(1);
    const ocak3 = izgara.find((g) => g.tarih === '2027-01-03')!; // gelecek, komşu ay
    expect(yildizOpakligi(ocak3, TAM_GUN_ESIGI)).toBe(0.42);
  });

  test('AY SINIRINI AŞAN SERİ: oncesiBagli iken ilk yıldızdan panel kenarına kuyruk çizilir; yoksa çizilmez', () => {
    const { izgara, zincirler } = aySiniriIzgarasi();
    const ui = (oncesiBagli: boolean) => (
      <GokPaneli izgara={izgara} zincirler={zincirler} ayAdi="Aralık 2026" bugun="2026-12-04" tamGunEsigi={TAM_GUN_ESIGI} mevcutSeri={25} oncesiBagli={oncesiBagli} />
    );
    const tree = render(ui(true));
    genislikSimuleEt(tree, 350);
    const kuyruk = tree.root.findAll((d) => d.props.testID === 'gok-kuyruk-once' && typeof d.props.d === 'string')[0];
    // Kenardan (x=0) başlar, ilk yıldızın (soldan sağa dilde) solunda biter.
    expect(kuyruk.props.d).toMatch(/^M 0 /);
    expect(kuyruk.props.stroke).toBe('url(#kuyrukOnce)');
    act(() => tree.update(ui(false)));
    expect(tree.root.findAll((d) => d.props.testID === 'gok-kuyruk-once')).toHaveLength(0);
  });

  test('YÜKLENİRKEN İSKELET: bos iken zemin + başlık çizilir, yıldız/nabız/parıltı YOK; veri gelince açılış YİNE oynar', () => {
    const { izgara, zincirler } = ornekIzgaraKur();
    const ui = (bos: boolean) => (
      <GokPaneli izgara={izgara} zincirler={zincirler} ayAdi="Temmuz 2026" bugun="2026-07-10" tamGunEsigi={TAM_GUN_ESIGI} mevcutSeri={3} bos={bos} />
    );
    const tree = render(ui(true));
    // Ölçüm beklemeden ilk çizimde zemin var (tahmini genişlik) — panel sıfır yükseklikten zıplamaz.
    expect(tree.root.findAll((d) => d.props.testID === 'gok-zemin').length).toBeGreaterThan(0);
    expect(tree.root.findAll((d) => d.props.testID === 'gok-icerik')).toHaveLength(0);
    expect(tree.root.findAllByType(Parilti)).toHaveLength(0);
    expect(tree.root.findAllByType(BugununNabzi)).toHaveLength(0);
    withTimingMock.mockClear();
    act(() => tree.update(ui(false)));
    // Yer tutucu açılışı tüketmedi: yıldızlar giriş animasyonunu kurar.
    expect(withTimingMock).toHaveBeenCalled();
    expect(tree.root.findAllByType(AnimasyonluYildiz).length).toBeGreaterThan(0);
  });
});
